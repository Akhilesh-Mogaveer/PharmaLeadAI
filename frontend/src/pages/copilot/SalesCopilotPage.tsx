import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Sparkles,
  Send,
  FileText,
  ShieldCheck,
  AlertTriangle,
  Building2,
  Mail,
  CheckCircle2,
  ExternalLink,
  Copy,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import {
  analyzeCustomerInquiryApi,
  CopilotEmailDraft,
  CopilotResponsePayload,
  generateGroundedEmailDraft,
  generateSalesDossierApi,
  queryGroundedCopilotApi,
  runGroundedCopilotQuery,
  scanDraftForComplianceIssues,
} from '@/services/copilotService';
import { EmptyState } from '@/components/ui/primitives';
import { extractApiErrorMessage } from '@/services/apiClient';
import { InquiryAnalysisResult, SalesDossierResult } from '@/types/api';
import { ConsentBadge, PriorityBadge, ScorePill } from '@/components/status/Badges';
import { SUPPORTED_LANGUAGES } from '@/i18n';

const SUGGESTED_PROMPT_KEYS = ['brief', 'hot', 'stalled', 'score', 'reps', 'followups'] as const;

export const SalesCopilotPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const languageName = SUPPORTED_LANGUAGES.find((l) => l.code === i18n.resolvedLanguage)?.native ?? 'English';
  const isEnglish = (i18n.resolvedLanguage ?? 'en') === 'en';
  const tw = (label: string) => t(`copilot.workflow.${label}`, { defaultValue: label });
  const tf = (label: string) => t(`copilot.field.${label}`, { defaultValue: label });
  const [searchParams] = useSearchParams();
  const {
    leads,
    opportunities,
    representatives,
    submitDraftToComplianceQueue,
    pushToast,
    loadingLive,
  } = usePharmaLead();

  const initialLeadId = searchParams.get('leadId') || leads[0]?.id || '';
  const [contextLeadId, setContextLeadId] = useState(initialLeadId);
  const selectedLead = leads.find((l) => l.id === contextLeadId || l.leadCode === contextLeadId) || leads[0];

  useEffect(() => {
    if (!contextLeadId && leads.length > 0) {
      setContextLeadId(leads[0].id);
    }
  }, [contextLeadId, leads.length]);

  const [input, setInput] = useState('');
  const [expandedEvidenceIds, setExpandedEvidenceIds] = useState<Record<string, boolean>>({});
  const [queryBusy, setQueryBusy] = useState(false);
  const [responses, setResponses] = useState<CopilotResponsePayload[]>([]);
  const [inquiryText, setInquiryText] = useState('');
  const [inquiryResult, setInquiryResult] = useState<InquiryAnalysisResult | null>(null);
  const [inquiryBusy, setInquiryBusy] = useState(false);
  const [dossierResult, setDossierResult] = useState<SalesDossierResult | null>(null);
  const [dossierBusy, setDossierBusy] = useState(false);

  const [draft, setDraft] = useState<CopilotEmailDraft>(() =>
    selectedLead
      ? generateGroundedEmailDraft(selectedLead)
      : {
          recipientName: '',
          recipientEmail: '',
          subject: '',
          body: '',
          consentCheck: 'Restricted - Action Gated',
          complianceClean: false,
          complianceNote: '',
          supportingFacts: [],
        }
  );
  const [draftApproved, setDraftApproved] = useState(false);

  useEffect(() => {
    if (!selectedLead) return;
    setDraft(generateGroundedEmailDraft(selectedLead));
    setDraftApproved(false);
    setDossierResult(null);
  }, [selectedLead?.id]);

  if (!selectedLead) {
    return (
      <div className="py-12">
        <EmptyState
          title={loadingLive ? 'Loading AI Sales Copilot...' : 'No Lead Records Available'}
          description="Create or import a lead to query grounded CRM intelligence, analyze inquiries, and draft compliant outreach."
        />
      </div>
    );
  }

  const executePrompt = async (promptText: string) => {
    if (!promptText.trim()) return;
    setQueryBusy(true);
    try {
      const apiRes = await queryGroundedCopilotApi({
        query: promptText,
        lead_id: selectedLead.id,
      });
      const payload: CopilotResponsePayload = {
        id: `COP-${Date.now()}`,
        workflowLabel: apiRes.workflow,
        prompt: promptText,
        narrative: apiRes.narrative,
        cards: apiRes.cards || [],
        referencedIds: apiRes.referenced_ids || [],
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        emailDraft: apiRes.email_draft
          ? {
              recipientName: apiRes.email_draft.recipient_name,
              recipientEmail: apiRes.email_draft.recipient_email,
              subject: apiRes.email_draft.subject,
              body: apiRes.email_draft.body,
              consentCheck: apiRes.email_draft.consent_verified ? 'Verified' : 'Restricted - Action Gated',
              complianceClean: apiRes.email_draft.consent_verified,
              complianceNote: apiRes.email_draft.compliance_note,
              supportingFacts: apiRes.referenced_ids || [],
            }
          : undefined,
      };
      setResponses((prev) => [payload, ...prev]);
      if (payload.emailDraft) {
        setDraft(payload.emailDraft);
        setDraftApproved(false);
      }
      setInput('');
    } catch {
      const res = runGroundedCopilotQuery(
        promptText,
        selectedLead,
        leads,
        opportunities,
        representatives
      );
      setResponses((prev) => [res, ...prev]);
      if (res.emailDraft) {
        setDraft(res.emailDraft);
        setDraftApproved(false);
      }
      setInput('');
    } finally {
      setQueryBusy(false);
    }
  };

  const handleAnalyzeInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inquiryText.trim()) return;
    setInquiryBusy(true);
    try {
      const res = await analyzeCustomerInquiryApi(inquiryText.trim(), selectedLead.id);
      setInquiryResult(res);
      pushToast('Inquiry Analyzed', `Intent: ${res.primary_intent || 'Evaluated'}`);
    } catch (err) {
      pushToast('Inquiry Analysis Failed', extractApiErrorMessage(err), 'error');
    } finally {
      setInquiryBusy(false);
    }
  };

  const handleGenerateDossier = async () => {
    setDossierBusy(true);
    try {
      const res = await generateSalesDossierApi(selectedLead.id);
      setDossierResult(res);
      if (res.email_draft) {
        setDraft((prev) => ({
          ...prev,
          subject: res.email_draft!.subject || prev.subject,
          body: res.email_draft!.body || prev.body,
        }));
        setDraftApproved(false);
      }
      pushToast('AI Sales Dossier Generated', `Source: ${res.source_service || 'Phase 5 NLP'}`);
    } catch (err) {
      pushToast('Dossier Generation Failed', extractApiErrorMessage(err), 'error');
    } finally {
      setDossierBusy(false);
    }
  };

  const liveComplianceScan = scanDraftForComplianceIssues(draft.body, selectedLead.consentStatus);

  const handleCopyText = (text: string, label: string) => {
    navigator.clipboard?.writeText(text);
    pushToast(t('copilot.copiedTitle'), label);
  };

  const handleApproveDraft = () => {
    if (!liveComplianceScan.passed) {
      submitDraftToComplianceQueue({
        leadId: selectedLead.id,
        organizationName: selectedLead.organizationName,
        recipient: `${draft.recipientName} <${draft.recipientEmail}>`,
        subject: draft.subject,
        draftBody: draft.body,
        flaggedPhrase: liveComplianceScan.flaggedPhrase || 'Policy Flag',
        violationCategory:
          selectedLead.consentStatus !== 'Granted'
            ? 'Missing Consent Verification'
            : 'Off-Label / Unverified Clinical Claim',
        ruleReference: 'UCPMP 2024 §4.2 & Internal HCP Communication Gate',
        severity: 'Critical',
        createdBy: 'AI Sales Copilot Draft Editor',
      });
      return;
    }
    setDraftApproved(true);
    pushToast(t('copilot.approvedToastTitle'), t('copilot.approvedNote'));
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <p className="eyebrow mb-1.5">{t('nav.groups.intelligence')}</p>
          <h1 className="page-title">{t('pages.copilot.title')}</h1>
          <p className="page-subtitle">{t('pages.copilot.subtitle')}</p>
        </div>

        <div className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs">
          <Building2 className="w-3.5 h-3.5 text-ai-500 shrink-0" />
          <label htmlFor="copilot-context" className="text-slate-500 shrink-0">{t('copilot.contextLabel')}</label>
          <select
            id="copilot-context"
            aria-label={t('copilot.contextAria')}
            value={contextLeadId}
            onChange={(e) => setContextLeadId(e.target.value)}
            className="font-medium text-slate-900 dark:text-white bg-transparent focus:outline-none max-w-[240px]"
          >
            {leads.map((l) => (
              <option key={l.id} value={l.id} className="bg-white dark:bg-slate-900">
                {l.organizationName} ({l.id})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Prompt Composer & Structured Responses */}
        <div className="xl:col-span-7 space-y-4">
          <div className="enterprise-card p-4 space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                executePrompt(input);
              }}
              className="flex gap-2"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t('copilot.placeholder')}
                aria-label={t('copilot.placeholder')}
                lang={i18n.resolvedLanguage}
                className="input-field text-xs flex-1"
              />
              <button type="submit" disabled={queryBusy} className="btn-ai text-xs shrink-0">
                <Send className="w-3.5 h-3.5" /> {queryBusy ? 'Querying...' : t('copilot.ask')}
              </button>
              <button
                type="button"
                disabled={dossierBusy}
                onClick={() => void handleGenerateDossier()}
                className="btn-secondary text-xs shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                {dossierBusy ? 'Building...' : 'Sales Dossier'}
              </button>
            </form>

            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_PROMPT_KEYS.map((k) => t(`copilot.suggested.${k}`)).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => executePrompt(q)}
                  className="text-left text-[11px] px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-ai-50 dark:hover:bg-ai-950/50 hover:text-ai-600 dark:hover:text-ai-300 text-slate-600 dark:text-slate-300 transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <p className="text-meta text-ink-secondary px-1">
            {t('copilot.languageNote', { language: languageName })}
            {!isEnglish && <> {t('copilot.narrativeNote')}</>}
          </p>

          {/* Phase 5: Live Unstructured Inquiry Intelligence & Sales Dossier */}
          <div className="enterprise-card p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <p className="font-semibold text-ink">Phase 5 — Analyze Incoming Customer Inquiry (`/copilot/analyze-inquiry`)</p>
              {inquiryResult?.source_service && (
                <span className="font-mono text-[10px] text-ink-tertiary">{inquiryResult.source_service}</span>
              )}
            </div>
            <form onSubmit={handleAnalyzeInquiry} className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={inquiryText}
                onChange={(e) => setInquiryText(e.target.value)}
                placeholder="Paste RFP text or physician email inquiry (e.g., Need OncoTrack NGS evaluation before Q2 committee)"
                className="input-field text-xs flex-1"
              />
              <button type="submit" disabled={inquiryBusy} className="btn-teal text-xs shrink-0">
                {inquiryBusy ? 'Analyzing...' : 'Analyze Inquiry'}
              </button>
            </form>
            {inquiryResult && (
              <div className="p-3 rounded-lg bg-surface-subtle border border-line space-y-1">
                <p className="font-semibold text-ink">
                  Intent: {inquiryResult.primary_intent || 'Detected'} · Urgency: {inquiryResult.urgency_level || 'Standard'} · Stage: {inquiryResult.buying_stage || 'Evaluation'}
                </p>
                {inquiryResult.recommended_next_steps && inquiryResult.recommended_next_steps.length > 0 && (
                  <p className="text-ink-secondary">
                    Recommended Steps: {inquiryResult.recommended_next_steps.join(' · ')}
                  </p>
                )}
              </div>
            )}
            {dossierResult && (
              <div className="p-3 rounded-lg bg-teal-50/50 dark:bg-teal-950/20 border border-teal-200 dark:border-teal-800 space-y-1">
                <p className="font-semibold text-teal-900 dark:text-teal-200">AI Sales Intelligence Dossier</p>
                {dossierResult.executive_summary && (
                  <p className="text-ink-secondary leading-relaxed">{dossierResult.executive_summary}</p>
                )}
                {dossierResult.recommended_next_actions && dossierResult.recommended_next_actions.length > 0 && (
                  <p className="text-teal-800 dark:text-teal-300">
                    Next Actions: {dossierResult.recommended_next_actions.join(' · ')}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Structured output: summary, supporting records, sources */}
          <div className="space-y-4">
            {responses.map((resp, idx) => {
              const evidenceOpen = expandedEvidenceIds[resp.id] ?? idx === 0;
              return (
                <div key={resp.id} className="enterprise-card p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="inline-flex items-center gap-2 text-[11px]">
                        <span className="badge-ai">{tw(resp.workflowLabel)}</span>
                        <span className="font-mono text-ink-tertiary">{resp.timestamp}</span>
                      </span>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                        {resp.prompt}
                      </h3>
                    </div>
                    <button
                      onClick={() => handleCopyText(resp.narrative, t('copilot.copySummary'))}
                      className="icon-btn shrink-0"
                      title={t('copilot.copySummary')}
                      aria-label={t('copilot.copySummary')}
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* 1. Summary */}
                  <div className="space-y-1">
                    <p className="eyebrow">{t('copilot.summary')}</p>
                    <p lang="en" className="text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed">
                      {resp.narrative}
                    </p>
                  </div>

                  {/* 2. Collapsible Grounded Evidence */}
                  {resp.cards.length > 0 && (
                    <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
                      <button
                        type="button"
                        aria-expanded={evidenceOpen}
                        onClick={() =>
                          setExpandedEvidenceIds((prev) => ({ ...prev, [resp.id]: !evidenceOpen }))
                        }
                        className="flex items-center justify-between w-full text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-ink-tertiary" aria-hidden />
                          {t('copilot.evidenceCount', { count: resp.cards.length })}
                        </span>
                        {evidenceOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>

                      {evidenceOpen && (
                        <div className="mt-3 space-y-2.5">
                          {resp.cards.map((card, i) => (
                            <div
                              key={i}
                              className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-2 text-xs"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-slate-900 dark:text-white">
                                  {card.title}
                                </span>
                                <span lang="en" className="font-mono text-[10px] px-2 py-0.5 rounded bg-surface-subtle text-ink-secondary font-medium">
                                  {card.badge}
                                </span>
                              </div>
                              <div className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                                {card.items.map((item, j) => (
                                  <div key={j} className="py-1.5 flex flex-col sm:flex-row sm:justify-between gap-1">
                                    <span className="text-slate-500 shrink-0">{tf(item.label)}</span>
                                    <span lang="en" className="font-medium text-slate-900 dark:text-white sm:text-right max-w-md">
                                      {item.value}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* 3. Referenced Record Shortcuts */}
                  {resp.referencedIds.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <span className="text-[11px] text-slate-400 mr-1">{t('copilot.sources')}:</span>
                      {resp.referencedIds.map((refId) => (
                        <button
                          key={refId}
                          onClick={() => {
                            if (refId.startsWith('LEAD-')) navigate(`/leads/${refId}`);
                            else if (refId.startsWith('OPP-')) navigate('/opportunities');
                            else navigate('/territories');
                          }}
                          className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-teal-700 dark:text-teal-400 hover:underline inline-flex items-center gap-1"
                        >
                          {refId} <ExternalLink className="w-2.5 h-2.5" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Record Snapshot + Compliance-Gated Draft */}
        <div className="xl:col-span-5 space-y-4">
          <div className="enterprise-card p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-400">
                {t('copilot.activeRecord')} · <span className="font-mono">{selectedLead.id}</span>
              </span>
              <div className="flex items-center gap-1.5">
                <ScorePill score={selectedLead.qualificationScore} />
                <PriorityBadge priority={selectedLead.priority} />
              </div>
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {selectedLead.organizationName}
              </p>
              <p className="text-slate-500 mt-0.5">
                {selectedLead.contactName} ({selectedLead.contactTitle}) · {selectedLead.city}
              </p>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
              <ConsentBadge status={selectedLead.consentStatus} />
              <span className="text-slate-500">
                {t('copilot.owner')}: <strong className="text-slate-800 dark:text-slate-200">{selectedLead.assignedRepName || t('common.unassigned')}</strong>
              </span>
            </div>
          </div>

          <div className="enterprise-card p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h2 className="card-title flex items-center gap-2">
                <Mail className="w-4 h-4 text-teal-600" />
                {t('copilot.draftTitle')}
              </h2>
              <button
                onClick={() => {
                  setDraft({
                    ...draft,
                    body: `${draft.body}\n\nNote: Our assay guarantees 100% superiority over all competing hospital panels.`,
                  });
                  setDraftApproved(false);
                }}
                className="text-[11px] text-amber-700 dark:text-amber-400 hover:underline font-medium"
                title={t('copilot.testGateTitle')}
              >
                {t('copilot.testGate')}
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {!isEnglish && <p className="text-meta text-ink-secondary">{t('copilot.draftLanguageNote')}</p>}
              <div>
                <label htmlFor="draft-recipient" className="block text-slate-500 mb-1">{t('copilot.recipient')}</label>
                <input
                  id="draft-recipient"
                  readOnly
                  value={`${draft.recipientName} <${draft.recipientEmail}>`}
                  className="input-field text-xs bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label htmlFor="draft-subject" className="block text-slate-500 mb-1">{t('copilot.subject')}</label>
                <input
                  id="draft-subject"
                  lang="en"
                  value={draft.subject}
                  onChange={(e) => {
                    setDraft({ ...draft, subject: e.target.value });
                    setDraftApproved(false);
                  }}
                  className="input-field text-xs"
                />
              </div>
              <div>
                <label htmlFor="draft-body" className="block text-slate-500 mb-1">{t('copilot.body')}</label>
                <textarea
                  id="draft-body"
                  lang="en"
                  rows={7}
                  value={draft.body}
                  onChange={(e) => {
                    setDraft({ ...draft, body: e.target.value });
                    setDraftApproved(false);
                  }}
                  className="input-field text-xs leading-relaxed"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {draft.supportingFacts.map((f) => (
                  <span
                    key={f}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] text-slate-600 dark:text-slate-300"
                  >
                    <FileText className="w-3 h-3" /> {f}
                  </span>
                ))}
              </div>

              {liveComplianceScan.passed ? (
                <div className="p-3 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-emerald-900 dark:text-emerald-200">{t('copilot.gatePassed')}</p>
                    <p className="text-emerald-800 dark:text-emerald-300 mt-0.5">{t('copilot.gatePassedDesc')}</p>
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-rose-900 dark:text-rose-200">
                      {t('copilot.gateBlocked', { phrase: liveComplianceScan.flaggedPhrase })}
                    </p>
                    <p lang="en" className="text-rose-800 dark:text-rose-300 mt-0.5">{liveComplianceScan.reason}</p>
                  </div>
                </div>
              )}

              {draftApproved ? (
                <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 text-emerald-900 dark:text-emerald-200 font-medium flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  {t('copilot.approvedNote')}
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    onClick={() => handleCopyText(`Subject: ${draft.subject}\n\n${draft.body}`, t('copilot.draftTitle'))}
                    className="btn-secondary text-xs py-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" /> {t('copilot.copy')}
                  </button>
                  <button
                    onClick={() => navigate('/compliance?tab=studio')}
                    className="btn-secondary text-xs py-1.5"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-teal-600" /> {t('copilot.reviewStudio')}
                  </button>
                  <button onClick={handleApproveDraft} className="btn-teal text-xs py-1.5">
                    {liveComplianceScan.passed ? t('copilot.approve') : t('copilot.sendReview')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
