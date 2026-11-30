import React, { useState, useEffect } from 'react';
import {
  CommunicationDraft,
  ComplianceFinding,
  ApprovedProductSpec,
} from '@/types/complianceGuard';
import {
  complianceGuardService,
  APPROVED_PRODUCT_SPECS,
} from '@/services/complianceGuardService';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import { ProductOpportunitySelector } from './ProductOpportunitySelector';
import { ComplianceTextEditor } from './ComplianceTextEditor';
import { ComplianceFindingsList } from './ComplianceFindingsList';
import { ComplianceApprovalPanel } from './ComplianceApprovalPanel';
import { ComplianceReviewHistoryModal } from './ComplianceReviewHistoryModal';
import {
  Search,
  Sparkles,
  RefreshCw,
  Plus,
  FileCheck2,
  AlertOctagon,
  CheckCircle2,
  FileText,
  Sliders,
} from 'lucide-react';

export const CommunicationReviewStudio: React.FC = () => {
  const { opportunities, leads, currentRole } = usePharmaLead();

  const [drafts, setDrafts] = useState<CommunicationDraft[]>([]);
  const [selectedDraftId, setSelectedDraftId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Active Draft Form State
  const [recipient, setRecipient] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [opportunityId, setOpportunityId] = useState('OPP-301');
  const [productId, setProductId] = useState('PROD-01');

  // Inspection & Modals
  const [selectedFindingId, setSelectedFindingId] = useState<string | null>(null);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const activeDraft = drafts.find((d) => d.id === selectedDraftId) || drafts[0] || null;

  // Load drafts on mount
  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const loadedDrafts = await complianceGuardService.getCommunicationDrafts();
        setDrafts(loadedDrafts);
        if (loadedDrafts.length > 0) {
          const first = loadedDrafts[0];
          setSelectedDraftId(first.id);
          setRecipient(`${first.recipientName} <${first.recipientEmail}>`);
          setSubject(first.subject);
          setBody(first.body);
          setOpportunityId(first.opportunityId);
          setProductId(first.productId);
          if (first.findings.length > 0) {
            setSelectedFindingId(first.findings[0].id);
          }
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  // When selected draft changes
  const handleSelectDraft = (d: CommunicationDraft) => {
    setSelectedDraftId(d.id);
    setRecipient(`${d.recipientName} <${d.recipientEmail}>`);
    setSubject(d.subject);
    setBody(d.body);
    setOpportunityId(d.opportunityId);
    setProductId(d.productId);
    setSelectedFindingId(d.findings.length > 0 ? d.findings[0].id : null);
  };

  // 1. Analyze Communication Action
  const handleAnalyzeCommunication = async () => {
    setScanning(true);
    try {
      const response = await complianceGuardService.analyzeCommunication({
        draftId: activeDraft?.id,
        opportunityId,
        productId,
        recipient,
        subject,
        body,
      });

      // Update active draft with scan results
      if (activeDraft) {
        const updatedDraft: CommunicationDraft = {
          ...activeDraft,
          subject,
          body,
          opportunityId,
          productId,
          findings: response.findings,
          overallScore: response.complianceScore,
          status: response.passed
            ? 'Pending Compliance Review'
            : 'Blocked - Policy Violations',
          lastAnalyzedAt: response.analyzedAt,
          history: [
            {
              id: `HIST-${Date.now().toString(36).toUpperCase()}`,
              version: activeDraft.version,
              timestamp: response.analyzedAt,
              actor: 'Compliance Guard Engine',
              actorRole: 'Automated Governance System',
              action: 'Analyzed',
              findingsCount: response.findings.length,
              criticalCount: response.findings.filter((f) => f.severity === 'Critical').length,
              summary: response.scanSummary,
            },
            ...activeDraft.history,
          ],
        };

        const newDrafts = drafts.map((d) => (d.id === updatedDraft.id ? updatedDraft : d));
        setDrafts(newDrafts);
        setSelectedFindingId(response.findings.length > 0 ? response.findings[0].id : null);

        if (response.passed) {
          showToast('✓ Compliance scan passed! No regulatory policy violations detected.');
        } else {
          showToast(`Compliance scan identified ${response.findings.length} issues requiring author review.`);
        }
      }
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Compliance scan failed');
    } finally {
      setScanning(false);
    }
  };

  // 2. Apply Suggested Regulatory Fix
  const handleApplyFix = (finding: ComplianceFinding) => {
    if (!finding.suggestedCorrection) return;

    let updatedBody = body;
    let updatedSubject = subject;

    if (finding.category === 'Missing required disclaimers') {
      // Append disclaimer to bottom of body
      updatedBody = `${updatedBody.trim()}\n\n${finding.suggestedCorrection}`;
    } else if (finding.problematicText) {
      // Replace phrase in body or subject
      const regex = new RegExp(finding.problematicText, 'gi');
      updatedBody = updatedBody.replace(regex, finding.suggestedCorrection);
      updatedSubject = updatedSubject.replace(regex, finding.suggestedCorrection);
    }

    setBody(updatedBody);
    setSubject(updatedSubject);

    // Mark finding as applied
    if (activeDraft) {
      const updatedFindings = activeDraft.findings.map((f) =>
        f.id === finding.id ? { ...f, status: 'Applied' as const } : f
      );
      const updatedDraft: CommunicationDraft = {
        ...activeDraft,
        body: updatedBody,
        subject: updatedSubject,
        findings: updatedFindings,
        history: [
          {
            id: `HIST-${Date.now().toString(36).toUpperCase()}`,
            version: activeDraft.version,
            timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16),
            actor: 'Current Author',
            actorRole: 'Commercial Specialist',
            action: 'Fix Applied',
            findingsCount: updatedFindings.filter((f) => f.status === 'Unresolved').length,
            criticalCount: updatedFindings.filter(
              (f) => f.status === 'Unresolved' && f.severity === 'Critical'
            ).length,
            summary: `Applied regulatory fix for: ${finding.category} (${finding.regulatoryCode}).`,
          },
          ...activeDraft.history,
        ],
      };
      setDrafts(drafts.map((d) => (d.id === updatedDraft.id ? updatedDraft : d)));
      showToast(`Applied fix for: ${finding.category}`);
    }
  };

  // 3. Dismiss Minor Finding with Documented Reason
  const handleDismissFinding = (findingId: string, reason: string) => {
    if (!activeDraft) return;
    const updatedFindings = activeDraft.findings.map((f) =>
      f.id === findingId
        ? { ...f, status: 'Dismissed' as const, dismissalReason: reason }
        : f
    );
    const updatedDraft: CommunicationDraft = {
      ...activeDraft,
      findings: updatedFindings,
    };
    setDrafts(drafts.map((d) => (d.id === updatedDraft.id ? updatedDraft : d)));
    showToast('Documented finding exception');
  };

  // 4. Save Draft Action
  const handleSaveDraft = async () => {
    if (!activeDraft) return;
    setSaving(true);
    try {
      const saved = await complianceGuardService.saveCommunicationDraft({
        ...activeDraft,
        subject,
        body,
        recipientName: recipient.split('<')[0].trim(),
        recipientEmail: recipient.includes('<') ? recipient.split('<')[1].replace('>', '').trim() : recipient,
        opportunityId,
        productId,
      });
      setDrafts(drafts.map((d) => (d.id === saved.id ? saved : d)));
      showToast(`Saved draft version ${saved.version}`);
    } finally {
      setSaving(false);
    }
  };

  // 5. Submit for Approval Action
  const handleSubmitForApproval = async (notes?: string) => {
    if (!activeDraft) return;
    setSubmitting(true);
    try {
      const submitted = await complianceGuardService.submitForApproval(activeDraft.id, notes);
      setDrafts(drafts.map((d) => (d.id === submitted.id ? submitted : d)));
      showToast('Draft submitted to Institutional Regulatory Committee');
    } finally {
      setSubmitting(false);
    }
  };

  // 6. Authorized Reviewer Approve Action
  const handleApproveDraft = async (notes: string) => {
    if (!activeDraft) return;
    const approved = await complianceGuardService.approveDraft(activeDraft.id, notes);
    setDrafts(drafts.map((d) => (d.id === approved.id ? approved : d)));
    showToast('Communication draft certified & authorized for outbound transmission');
  };

  // 7. Create New Draft
  const handleCreateNewDraft = async () => {
    const opp = opportunities[0];
    const newDraft = await complianceGuardService.saveCommunicationDraft({
      opportunityId: opp?.id || 'OPP-301',
      organizationName: opp?.organizationName || 'ABC Multispecialty Hospital',
      productId: 'PROD-01',
      productName: 'OncoTrack Comprehensive NGS Assay Suite',
      recipientName: 'Dr. Arvind Deshmukh',
      recipientEmail: 'a.deshmukh@abchospitals.org',
      recipientDesignation: 'Head of Oncology',
      subject: 'Product Technical Information Dossier',
      body: 'Dear Doctor,\n\nPlease find the attached validation dossier regarding our diagnostic panel.',
      status: 'Draft',
    });
    setDrafts([newDraft, ...drafts]);
    handleSelectDraft(newDraft);
    showToast('Initialized new communication draft');
  };

  const unresolvedCriticalCount =
    activeDraft?.findings.filter((f) => f.status === 'Unresolved' && f.severity === 'Critical').length || 0;
  const canSubmitForApproval = unresolvedCriticalCount === 0;
  const canApprove = currentRole === 'Administrator' || currentRole === 'Sales Manager';

  if (loading) {
    return (
      <div className="py-16 flex flex-col items-center justify-center space-y-3">
        <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin" />
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
          Loading Communication Compliance Review Studio...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-xl border border-slate-700 flex items-center gap-2 animate-in fade-in slide-in-from-bottom-3 duration-200">
          <CheckCircle2 className="w-4 h-4 text-teal-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Studio Header Toolbar & Draft Selector */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Communication Compliance Review Studio
            </h2>
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300">
              UCPMP 2024 & CDSCO Gate
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Pre-flight outbound promotional communication review against approved product labels, therapeutic comparison rules, and mandatory disclaimers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Draft Dropdown */}
          <select
            value={selectedDraftId}
            onChange={(e) => {
              const target = drafts.find((d) => d.id === e.target.value);
              if (target) handleSelectDraft(target);
            }}
            className="input-field text-xs max-w-xs font-medium"
          >
            {drafts.map((d) => (
              <option key={d.id} value={d.id}>
                {d.id} — {d.organizationName} ({d.status})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleCreateNewDraft}
            className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1"
          >
            <Plus className="w-4 h-4" /> New Draft
          </button>

          {/* Analyze Communication Primary Action */}
          <button
            type="button"
            onClick={handleAnalyzeCommunication}
            disabled={scanning}
            className="btn-teal text-xs py-1.5 px-4 font-bold flex items-center gap-1.5 shadow-sm"
          >
            <Sparkles className={`w-4 h-4 ${scanning ? 'animate-spin' : ''}`} />
            {scanning ? 'Scanning Regulations...' : 'Analyze Communication'}
          </button>
        </div>
      </div>

      {/* 1. Regulated Product & Commercial Opportunity Selector */}
      <ProductOpportunitySelector
        opportunities={opportunities}
        selectedOpportunityId={opportunityId}
        onSelectOpportunity={setOpportunityId}
        products={APPROVED_PRODUCT_SPECS}
        selectedProductId={productId}
        onSelectProduct={setProductId}
        disabled={activeDraft?.status === 'Approved for Transmission'}
      />

      {/* 2. Main Studio Grid: Editor on Left, Findings on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Outbound Communication Text Editor */}
        <div className="lg:col-span-7 space-y-4">
          <ComplianceTextEditor
            recipient={recipient}
            onRecipientChange={setRecipient}
            subject={subject}
            onSubjectChange={setSubject}
            body={body}
            onBodyChange={setBody}
            findings={activeDraft?.findings || []}
            selectedFindingId={selectedFindingId}
            onSelectFinding={setSelectedFindingId}
            disabled={activeDraft?.status === 'Approved for Transmission'}
          />

          {/* Approval Governance Panel */}
          {activeDraft && (
            <ComplianceApprovalPanel
              status={activeDraft.status}
              canSubmitForApproval={canSubmitForApproval}
              canApprove={canApprove}
              unresolvedCriticalCount={unresolvedCriticalCount}
              reviewerInfo={activeDraft.reviewerInfo}
              reviewerNotes={activeDraft.reviewerNotes}
              onSaveDraft={handleSaveDraft}
              onSubmitForApproval={handleSubmitForApproval}
              onApprove={handleApproveDraft}
              onOpenHistory={() => setHistoryModalOpen(true)}
              saving={saving}
              submitting={submitting}
            />
          )}
        </div>

        {/* Right Column: Compliance Findings & Prescriptive Remediation */}
        <div className="lg:col-span-5 space-y-4">
          <ComplianceFindingsList
            findings={activeDraft?.findings || []}
            complianceScore={activeDraft?.overallScore || 100}
            overallRisk={
              unresolvedCriticalCount > 0
                ? 'Critical'
                : activeDraft?.findings.filter((f) => f.status === 'Unresolved' && f.severity === 'Major').length
                ? 'High'
                : 'Low'
            }
            selectedFindingId={selectedFindingId}
            onSelectFinding={setSelectedFindingId}
            onApplyFix={handleApplyFix}
            onDismiss={handleDismissFinding}
          />
        </div>
      </div>

      {/* Review History & Audit Modal */}
      {activeDraft && (
        <ComplianceReviewHistoryModal
          open={historyModalOpen}
          history={activeDraft.history}
          draftId={activeDraft.id}
          onClose={() => setHistoryModalOpen(false)}
        />
      )}
    </div>
  );
};
