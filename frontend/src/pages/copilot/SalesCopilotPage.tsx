import React, { useEffect, useState } from 'react';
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
  Info,
} from 'lucide-react';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import {
  CopilotEmailDraft,
  CopilotResponsePayload,
  generateGroundedEmailDraft,
  runGroundedCopilotQuery,
  scanDraftForComplianceIssues,
} from '@/services/copilotService';
import { ConsentBadge, PriorityBadge, ScorePill } from '@/components/status/Badges';

const SUGGESTED_PROMPTS = [
  'Show high-priority oncology leads in Bengaluru.',
  'Which opportunities have had no activity for 14 days?',
  'Summarize ABC Multispecialty Hospital.',
  'Which representative has the most available capacity?',
  'Recommend the next action for this lead.',
  'Prepare a meeting brief for an assigned opportunity.',
];

export const SalesCopilotPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    leads,
    opportunities,
    representatives,
    submitDraftToComplianceQueue,
    pushToast,
  } = usePharmaLead();

  const initialLeadId = searchParams.get('leadId') || 'LEAD-1001';
  const [contextLeadId, setContextLeadId] = useState(initialLeadId);
  const selectedLead = leads.find((l) => l.id === contextLeadId) || leads[0];

  const [input, setInput] = useState('');
  const [responses, setResponses] = useState<CopilotResponsePayload[]>(() => [
    runGroundedCopilotQuery(
      'Prepare a meeting brief for ABC Multispecialty Hospital.',
      leads.find((l) => l.id === initialLeadId) || leads[0],
      leads,
      opportunities,
      representatives
    ),
  ]);

  // Editable Email Draft State
  const [draft, setDraft] = useState<CopilotEmailDraft>(() =>
    generateGroundedEmailDraft(leads.find((l) => l.id === initialLeadId) || leads[0])
  );
  const [draftApproved, setDraftApproved] = useState(false);

  useEffect(() => {
    setDraft(generateGroundedEmailDraft(selectedLead));
    setDraftApproved(false);
  }, [selectedLead]);

  const executePrompt = (promptText: string) => {
    if (!promptText.trim()) return;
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
  };

  const liveComplianceScan = scanDraftForComplianceIssues(draft.body, selectedLead.consentStatus);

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
    pushToast(
      'Draft Approved in CRM Workspace',
      'Validated on-label wording & consent. No external email sent (frontend-only mode).'
    );
  };

  return (
    <div className="space-y-5">
      {/* Header & Grounding Notice */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              AI Sales Copilot
            </h1>
            <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
              Deterministic Mock Assistant • LLM-Ready Contract
            </span>
          </div>
          <p className="text-sm text-slate-500">
            Strictly record-grounded briefings, pipeline risk checks, and UCPMP-gated communication drafts.
          </p>
        </div>

        {/* Context Lead Selector */}
        <div className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs">
          <Building2 className="w-4 h-4 text-indigo-600 shrink-0" />
          <span className="text-slate-500 shrink-0">Active Context:</span>
          <select
            value={contextLeadId}
            onChange={(e) => setContextLeadId(e.target.value)}
            className="font-semibold text-slate-900 dark:text-white bg-transparent focus:outline-none"
          >
            {leads.map((l) => (
              <option key={l.id} value={l.id} className="bg-white dark:bg-slate-900">
                {l.organizationName} ({l.id} • {l.city})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 text-xs text-indigo-950 dark:text-indigo-200">
        <Info className="w-4 h-4 text-indigo-600 shrink-0" />
        <span>
          <strong>Record Grounding Policy:</strong> Responses synthesize only fields present in selected PharmaLead AI records. Missing fields explicitly display <em>"Information not available in this record."</em> Ready for Google AI Studio / FastAPI `/api/copilot/query` integration.
        </span>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left & Center: Prompt Input, Suggested Questions & Structured Output Cards */}
        <div className="xl:col-span-7 space-y-4">
          {/* Prompt Composer */}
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
                placeholder="Ask a grounded commercial question about leads, capacity, stalled deals, or meeting prep..."
                className="input-field text-xs flex-1"
              />
              <button type="submit" className="btn-ai text-xs shrink-0">
                <Send className="w-3.5 h-3.5" /> Run Query
              </button>
            </form>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Suggested CRM Queries
              </p>
              <div className="flex flex-wrap gap-1.5">
                {SUGGESTED_PROMPTS.map((q) => (
                  <button
                    key={q}
                    onClick={() => executePrompt(q)}
                    className="text-left text-[11px] px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 hover:text-indigo-700 dark:hover:text-indigo-300 text-slate-700 dark:text-slate-300 transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Structured Copilot Response Stream */}
          <div className="space-y-4">
            {responses.map((resp) => (
              <div key={resp.id} className="enterprise-card p-5 space-y-4 border-l-4 border-l-indigo-600">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400 font-semibold">
                      Query • {resp.timestamp}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                      “{resp.prompt}”
                    </h3>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {resp.referencedIds.map((refId) => (
                      <button
                        key={refId}
                        onClick={() => {
                          if (refId.startsWith('LEAD-')) navigate(`/leads/${refId}`);
                          else if (refId.startsWith('OPP-')) navigate('/opportunities');
                          else navigate('/territories');
                        }}
                        className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-teal-700 dark:text-teal-400 hover:underline inline-flex items-center gap-1"
                      >
                        {refId} <ExternalLink className="w-2.5 h-2.5" />
                      </button>
                    ))}
                  </div>
                </div>

                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {resp.narrative}
                </p>

                <div className="grid grid-cols-1 gap-3">
                  {resp.cards.map((card, i) => (
                    <div
                      key={i}
                      className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-indigo-600" /> {card.title}
                        </span>
                        <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-semibold">
                          {card.badge}
                        </span>
                      </div>

                      <div className="divide-y divide-slate-200/70 dark:divide-slate-700/70">
                        {card.items.map((item, j) => (
                          <div key={j} className="py-1.5 flex flex-col sm:flex-row sm:justify-between gap-1">
                            <span className="text-slate-500 shrink-0">{item.label}</span>
                            <span className="font-medium text-slate-900 dark:text-white sm:text-right max-w-md">
                              {item.value}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Contextual Lead Card + Editable Grounded Email Draft & Compliance Check */}
        <div className="xl:col-span-5 space-y-4">
          {/* Selected Record Context Snapshot */}
          <div className="enterprise-card p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold uppercase tracking-wider text-slate-400 text-[10px]">
                Grounded Record Context ({selectedLead.id})
              </span>
              <div className="flex items-center gap-1.5">
                <ScorePill score={selectedLead.qualificationScore} />
                <PriorityBadge priority={selectedLead.priority} />
              </div>
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {selectedLead.organizationName}
              </p>
              <p className="text-slate-500">
                {selectedLead.contactName} ({selectedLead.contactTitle}) • {selectedLead.city}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <ConsentBadge status={selectedLead.consentStatus} />
              <span className="text-slate-500">
                Owner: <strong>{selectedLead.assignedRepName || 'Unassigned'}</strong>
              </span>
            </div>
          </div>

          {/* Communication Generation & Compliance Gate Preview */}
          <div className="enterprise-card p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-teal-600" />
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Editable Institutional Email Draft
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Contract: POST /api/copilot/draft (Simulated local approval only)
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setDraft({
                    ...draft,
                    body: `${draft.body}\n\nNote: Our assay guarantees 100% superiority over all competing hospital panels.`,
                  });
                  setDraftApproved(false);
                }}
                className="text-[11px] text-amber-700 hover:underline font-medium"
                title="Inject an unverified clinical claim to test the live compliance gate"
              >
                Test Compliance Trigger
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-500 mb-1">Recipient</label>
                <input
                  readOnly
                  value={`${draft.recipientName} <${draft.recipientEmail}>`}
                  className="input-field text-xs bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Subject Line</label>
                <input
                  value={draft.subject}
                  onChange={(e) => {
                    setDraft({ ...draft, subject: e.target.value });
                    setDraftApproved(false);
                  }}
                  className="input-field text-xs"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Editable Draft Body</label>
                <textarea
                  rows={8}
                  value={draft.body}
                  onChange={(e) => {
                    setDraft({ ...draft, body: e.target.value });
                    setDraftApproved(false);
                  }}
                  className="input-field text-xs leading-relaxed font-sans"
                />
              </div>

              {/* Supporting Grounded Facts */}
              <div className="flex flex-wrap gap-1.5">
                {draft.supportingFacts.map((f) => (
                  <span
                    key={f}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] text-slate-600 dark:text-slate-300"
                  >
                    <FileText className="w-3 h-3" /> {f}
                  </span>
                ))}
              </div>

              {/* Live Compliance Check Banner */}
              {liveComplianceScan.passed ? (
                <div className="p-3 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-teal-900 dark:text-teal-200">
                      Compliance & Consent Gate: Passed
                    </p>
                    <p className="text-teal-800 dark:text-teal-300 mt-0.5">
                      Consent is Granted and no unqualified superlative or off-label claims detected.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-rose-900 dark:text-rose-200">
                      Compliance Gate Blocked Approval: “{liveComplianceScan.flaggedPhrase}”
                    </p>
                    <p className="text-rose-800 dark:text-rose-300 mt-0.5">
                      {liveComplianceScan.reason}
                    </p>
                  </div>
                </div>
              )}

              {draftApproved ? (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 font-medium flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Approved for CRM record logging (External email transmission disabled without connected backend).
                </div>
              ) : (
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    onClick={() => navigate('/compliance?tab=studio')}
                    className="btn-secondary text-xs flex items-center gap-1"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
                    Open in Review Studio
                  </button>
                  <button
                    onClick={() => setDraft(generateGroundedEmailDraft(selectedLead))}
                    className="btn-secondary text-xs"
                  >
                    Reset to Grounded Template
                  </button>
                  <button onClick={handleApproveDraft} className="btn-teal text-xs">
                    {liveComplianceScan.passed
                      ? 'Approve Draft (Simulated CRM Log)'
                      : 'Submit Flagged Draft to Compliance Review'}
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
