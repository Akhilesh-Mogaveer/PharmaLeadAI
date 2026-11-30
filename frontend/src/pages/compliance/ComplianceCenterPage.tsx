import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  FileWarning,
  CheckCircle2,
  History,
  Lock,
  Sparkles,
  Sliders,
} from 'lucide-react';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import { ConsentStatus, FlaggedAIDraft } from '@/types';
import { ConsentBadge } from '@/components/status/Badges';
import { CommunicationReviewStudio } from '@/components/compliance/CommunicationReviewStudio';

export const ComplianceCenterPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    consents,
    flaggedDrafts,
    auditLogs,
    updateConsentStatus,
    reviewFlaggedDraft,
  } = usePharmaLead();

  const [tab, setTab] = useState<'studio' | 'gate' | 'consents' | 'audit'>('studio');
  const [selectedDraftId, setSelectedDraftId] = useState<string>(flaggedDrafts[0]?.id || '');

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'gate' || tabParam === 'consents' || tabParam === 'audit' || tabParam === 'studio') {
      setTab(tabParam);
    }
  }, [searchParams]);

  const activeDraft: FlaggedAIDraft | undefined =
    flaggedDrafts.find((d) => d.id === selectedDraftId) || flaggedDrafts[0];

  const [editedBody, setEditedBody] = useState<string>(activeDraft?.draftBody || '');
  const [reviewNote, setReviewNote] = useState<string>(
    'Removed unqualified clinical superiority & off-invoice rebate phrasing per UCPMP §4.2.'
  );
  const [acknowledgedReview, setAcknowledgedReview] = useState(false);

  const selectDraft = (d: FlaggedAIDraft) => {
    setSelectedDraftId(d.id);
    setEditedBody(d.draftBody);
    setAcknowledgedReview(false);
  };

  // Check if flagged phrase still exists in edited text
  const stillContainsFlaggedPhrase =
    activeDraft &&
    editedBody.toLowerCase().includes(activeDraft.flaggedPhrase.toLowerCase().slice(0, 22));

  // Highlight helper to visually emphasize flagged phrase
  const renderHighlightedText = (text: string, phrase: string) => {
    const idx = text.toLowerCase().indexOf(phrase.toLowerCase());
    if (idx === -1) return <span>{text}</span>;
    const before = text.slice(0, idx);
    const match = text.slice(idx, idx + phrase.length);
    const after = text.slice(idx + phrase.length);
    return (
      <>
        <span>{before}</span>
        <mark className="bg-rose-200 dark:bg-rose-900 text-rose-950 dark:text-rose-100 px-1 rounded font-semibold">
          {match}
        </mark>
        <span>{after}</span>
      </>
    );
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Compliance, Consent & Promotional Governance Center
        </h1>
        <p className="text-sm text-slate-500">
          HCP/HCO communication consent registry, flagged AI promotional draft review gate, and immutable audit trail.
        </p>
      </div>

      {/* Explicit Legal Disclaimer Banner */}
      <div className="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-start gap-2.5 text-xs">
        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <p className="text-amber-900 dark:text-amber-200">
          <strong>Governance Safeguard Notice:</strong> This module demonstrates configurable UCPMP / DPDP workflow gates, phrase highlighting, and human-in-the-loop sign-off. It is a product workflow demonstration, not a legal compliance certification.
        </p>
      </div>

      {/* Section Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800">
        {(
          [
            {
              id: 'studio',
              label: '1. Communication Review Studio',
            },
            {
              id: 'gate',
              label: `2. Promotional Draft Gate (${flaggedDrafts.filter((f) => f.status === 'Blocked - Pending Review').length} Blocked)`,
            },
            { id: 'consents', label: `3. Consent & Preference Registry (${consents.length})` },
            { id: 'audit', label: `4. Audit Events & Access Logs (${auditLogs.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
              tab === t.id
                ? 'border-teal-600 text-teal-700 dark:text-teal-400'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: COMMUNICATION REVIEW STUDIO */}
      {tab === 'studio' && <CommunicationReviewStudio />}

      {/* TAB 2: COMPLIANCE GATE FOR FLAGGED AI DRAFTS */}
      {tab === 'gate' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Queue */}
          <div className="lg:col-span-4 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Human Review Queue
            </p>
            {flaggedDrafts.map((d) => (
              <button
                key={d.id}
                onClick={() => selectDraft(d)}
                className={`w-full text-left enterprise-card p-4 space-y-1.5 ${
                  activeDraft?.id === d.id ? 'ring-2 ring-teal-600 border-teal-600' : ''
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-slate-500">{d.id}</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                      d.status === 'Blocked - Pending Review'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-teal-50 text-teal-700 border-teal-200'
                    }`}
                  >
                    {d.status}
                  </span>
                </div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">{d.organizationName}</p>
                <p className="text-xs text-rose-700 dark:text-rose-400 font-medium">
                  {d.violationCategory}
                </p>
              </button>
            ))}
          </div>

          {/* Review Inspector */}
          {activeDraft && (
            <div className="lg:col-span-8 enterprise-card p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-3">
                <div>
                  <span className="font-mono text-xs text-rose-600 font-semibold">
                    {activeDraft.id} • {activeDraft.severity} Severity
                  </span>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                    {activeDraft.subject}
                  </h2>
                  <p className="text-xs text-slate-500">Recipient: {activeDraft.recipient}</p>
                </div>
                <span className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-xs font-medium">
                  {activeDraft.ruleReference}
                </span>
              </div>

              {/* Highlighted Flagged Excerpt */}
              <div className="p-4 rounded-lg bg-rose-50/60 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 space-y-2 text-xs">
                <p className="font-bold text-rose-900 dark:text-rose-200 flex items-center gap-1.5">
                  <FileWarning className="w-4 h-4 text-rose-600" />
                  Highlighted Policy Trigger: {activeDraft.violationCategory}
                </p>
                <div className="p-3 rounded bg-white dark:bg-slate-900 border border-rose-100 dark:border-rose-900 whitespace-pre-wrap leading-relaxed text-slate-800 dark:text-slate-200">
                  {renderHighlightedText(activeDraft.draftBody, activeDraft.flaggedPhrase)}
                </div>
              </div>

              {activeDraft.status === 'Blocked - Pending Review' ? (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold">
                      Remediate Draft Wording Before Approval
                    </label>
                    <button
                      onClick={() =>
                        setEditedBody(
                          `Dear Stakeholder,\n\nAhead of our session with ${activeDraft.organizationName}, please find the CDSCO-cleared product specification sheet and NABL validation summary for technical review.\n\nWarm regards,\nPharmaLead Scientific Affairs`
                        )
                      }
                      className="text-teal-700 font-semibold hover:underline"
                    >
                      Auto-Strip Flagged Claim
                    </button>
                  </div>

                  <textarea
                    rows={5}
                    value={editedBody}
                    onChange={(e) => setEditedBody(e.target.value)}
                    className="input-field text-xs"
                  />

                  <div>
                    <label className="block font-medium mb-1">Reviewer Governance Decision Log Note</label>
                    <input
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      className="input-field text-xs"
                    />
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={acknowledgedReview}
                      onChange={(e) => setAcknowledgedReview(e.target.checked)}
                      className="rounded border-slate-300 text-teal-600"
                    />
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      I have reviewed the highlighted issue and confirm medical/commercial governance sign-off.
                    </span>
                  </label>

                  {stillContainsFlaggedPhrase && (
                    <p className="text-[11px] text-rose-600 flex items-center gap-1">
                      <Lock className="w-3 h-3" /> Approval remains blocked while the flagged phrase is still present in the text above. Click "Auto-Strip Flagged Claim" or edit the text, then check human sign-off.
                    </p>
                  )}

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      onClick={() =>
                        reviewFlaggedDraft(
                          activeDraft.id,
                          'Rejected',
                          editedBody,
                          `Rejected permanently: ${reviewNote}`
                        )
                      }
                      className="btn-secondary text-xs text-rose-700"
                    >
                      Reject Draft Permanently
                    </button>
                    <button
                      disabled={Boolean(stillContainsFlaggedPhrase) || !acknowledgedReview}
                      onClick={() =>
                        reviewFlaggedDraft(
                          activeDraft.id,
                          'Remediated & Approved',
                          editedBody,
                          reviewNote
                        )
                      }
                      className="btn-teal text-xs"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve Remediated Draft
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 text-xs text-teal-900 dark:text-teal-200">
                  Decision logged: <strong>{activeDraft.status}</strong> by {activeDraft.reviewedBy} at{' '}
                  {activeDraft.reviewedAt}. Note: {activeDraft.reviewNote}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CONSENT REGISTRY */}
      {tab === 'consents' && (
        <div className="enterprise-card overflow-hidden">
          <div className="p-4 border-b flex items-center justify-between">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-teal-600" /> Contact Consent & Channel Preference Registry
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800 text-[11px] uppercase text-slate-500 border-b">
                <tr>
                  <th className="py-3 px-4">Contact & Organization</th>
                  <th className="py-3 px-3">Purpose</th>
                  <th className="py-3 px-3">Permitted Channel</th>
                  <th className="py-3 px-3">Consent Status</th>
                  <th className="py-3 px-3">Captured / Withdrawal Timestamp</th>
                  <th className="py-3 px-4">Governance Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {consents.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900 dark:text-white">{c.contactName}</div>
                      <div className="text-[11px] text-slate-500">
                        {c.organizationName} • {c.contactEmail}
                      </div>
                    </td>
                    <td className="py-3 px-3">{c.purpose}</td>
                    <td className="py-3 px-3 font-medium">{c.channel}</td>
                    <td className="py-3 px-3">
                      <ConsentBadge status={c.status} />
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px] text-slate-500">
                      <div>Opt-in: {c.capturedAt.slice(0, 10)}</div>
                      {c.withdrawalTimestamp && (
                        <div className="text-rose-600">
                          Withdrawn: {c.withdrawalTimestamp.slice(0, 10)}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={c.status}
                        onChange={(e) => updateConsentStatus(c.id, e.target.value as ConsentStatus)}
                        aria-label={`Update consent for ${c.contactName}`}
                        className="input-field text-xs py-1 w-44"
                      >
                        <option value="Granted">Granted</option>
                        <option value="Pending Verification">Pending Verification</option>
                        <option value="Restricted">Restricted</option>
                        <option value="Withdrawn">Withdrawn</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: AUDIT EVENTS & ACCESS LOGS */}
      {tab === 'audit' && (
        <div className="enterprise-card overflow-hidden">
          <div className="p-4 border-b flex items-center justify-between">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <History className="w-4 h-4 text-indigo-600" /> System Audit Events & Access Logs
            </h2>
            <span className="text-xs text-slate-500">Contract: GET /api/compliance/audit-logs</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800 text-[11px] uppercase text-slate-500 border-b">
                <tr>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-3">Actor & Role</th>
                  <th className="py-3 px-3">Module</th>
                  <th className="py-3 px-3">Action</th>
                  <th className="py-3 px-3">Details</th>
                  <th className="py-3 px-4">Masked IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 px-4 font-mono text-[11px] whitespace-nowrap">{log.timestamp}</td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium">{log.actor}</div>
                      <div className="text-[10px] text-slate-400">{log.actorRole}</div>
                    </td>
                    <td className="py-2.5 px-3">{log.module}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px] font-semibold text-teal-700 dark:text-teal-400">
                      {log.action}
                    </td>
                    <td className="py-2.5 px-3 max-w-md">{log.details}</td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-slate-400">{log.ipMasked}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
