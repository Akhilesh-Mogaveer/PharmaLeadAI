import React, { useState, useEffect } from 'react';
import { tx } from '@/i18n';
import { useTranslation } from 'react-i18next';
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
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    currentRole,
    consents,
    flaggedDrafts,
    auditLogs,
    updateConsentStatus,
    reviewFlaggedDraft,
  } = usePharmaLead();
  const canApproveCompliance = currentRole === 'Administrator' || currentRole === 'Sales Manager';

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
        <p className="eyebrow mb-1.5">{t('nav.groups.governance')}</p>
        <h1 className="page-title">{t('pages.compliance.title')}</h1>
        <p className="page-subtitle">{t('pages.compliance.subtitle')}</p>
      </div>

      {/* Section Tabs */}
      <div className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
        {(
          [
            {
              id: 'studio',
              get label() { return tx('auto.mv2v61'); },
            },
            {
              id: 'gate',
              get label() { return tx('auto.1s08heo', { v0: flaggedDrafts.filter((f) => f.status === 'Blocked - Pending Review').length }); },
            },
            { id: 'consents', get label() { return tx('auto.1p0cu1x', { v0: consents.length }); } },
            { id: 'audit', get label() { return tx('auto.wdjieg', { v0: auditLogs.length }); } },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
              tab === t.id
                ? 'border-teal-600 text-teal-700 dark:text-teal-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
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
              {tx('auto.k8olcl')}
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
                    {tx('auto.o4t4cd', { v0: activeDraft.id, v1: activeDraft.severity })}
                  </span>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                    {activeDraft.subject}
                  </h2>
                  <p className="text-xs text-slate-500">{tx('auto.vhe7pw', { v0: activeDraft.recipient })}</p>
                </div>
                <span className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-xs font-medium">
                  {activeDraft.ruleReference}
                </span>
              </div>

              {/* Highlighted Flagged Excerpt */}
              <div className="p-4 rounded-lg bg-rose-50/60 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 space-y-2 text-xs">
                <p className="font-bold text-rose-900 dark:text-rose-200 flex items-center gap-1.5">
                  <FileWarning className="w-4 h-4 text-rose-600" />
                  {tx('auto.tbdm7g', { v0: activeDraft.violationCategory })}
                </p>
                <div className="p-3 rounded bg-white dark:bg-slate-900 border border-rose-100 dark:border-rose-900 whitespace-pre-wrap leading-relaxed text-slate-800 dark:text-slate-200">
                  {renderHighlightedText(activeDraft.draftBody, activeDraft.flaggedPhrase)}
                </div>
              </div>

              {activeDraft.status === 'Blocked - Pending Review' ? (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold">
                      {tx('auto.v3vgbq')}
                    </label>
                    <button
                      onClick={() =>
                        setEditedBody(
                          `Dear Stakeholder,\n\nAhead of our session with ${activeDraft.organizationName}, please find the CDSCO-cleared product specification sheet and NABL validation summary for technical review.\n\nWarm regards,\nPharmaLead Scientific Affairs`
                        )
                      }
                      className="text-teal-700 font-semibold hover:underline"
                    >
                      {tx('auto.1nbyi8j')}
                    </button>
                  </div>

                  <textarea
                    rows={5}
                    value={editedBody}
                    onChange={(e) => setEditedBody(e.target.value)}
                    className="input-field text-xs"
                  />

                  <div>
                    <label className="block font-medium mb-1">{tx('auto.1vur8hu')}</label>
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
                      {tx('auto.etul8s')}
                    </span>
                  </label>

                  {stillContainsFlaggedPhrase && (
                    <p className="text-[11px] text-rose-600 flex items-center gap-1">
                      <Lock className="w-3 h-3" /> {tx('auto.7uh26d')}
                    </p>
                  )}

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      disabled={!canApproveCompliance}
                      onClick={() =>
                        void reviewFlaggedDraft(
                          activeDraft.id,
                          'Rejected',
                          editedBody,
                          `Rejected permanently: ${reviewNote}`
                        )
                      }
                      className="btn-secondary text-xs text-rose-700 disabled:opacity-50"
                    >
                      {tx('auto.11iwhxg')}
                    </button>
                    <button
                      disabled={!canApproveCompliance || Boolean(stillContainsFlaggedPhrase) || !acknowledgedReview}
                      onClick={() =>
                        void reviewFlaggedDraft(
                          activeDraft.id,
                          'Remediated & Approved',
                          editedBody,
                          reviewNote
                        )
                      }
                      className="btn-teal text-xs disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> {canApproveCompliance ? tx('auto.hnaf1x') : 'Manager Review Required'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 text-xs text-teal-900 dark:text-teal-200">
                  {tx('auto.1wb8mg7')} <strong>{activeDraft.status}</strong>{' '}{tx('auto.1qj4dx4', { v0: activeDraft.reviewedBy, v1: activeDraft.reviewedAt, v2: activeDraft.reviewNote })}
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
              <ShieldCheck className="w-4 h-4 text-teal-600" /> {tx('auto.y1go4')}
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800 text-[11px] uppercase text-slate-500 border-b">
                <tr>
                  <th className="py-3 px-4">{tx('auto.bg8qso')}</th>
                  <th className="py-3 px-3">{tx('auto.4cofj5')}</th>
                  <th className="py-3 px-3">{tx('auto.jkysec')}</th>
                  <th className="py-3 px-3">{tx('auto.mqiihd')}</th>
                  <th className="py-3 px-3">{tx('auto.1s5f9pp')}</th>
                  <th className="py-3 px-4">{tx('auto.kva0wp')}</th>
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
                      <div>{tx('auto.nq12qq', { v0: c.capturedAt.slice(0, 10) })}</div>
                      {c.withdrawalTimestamp && (
                        <div className="text-rose-600">
                          {tx('auto.7co7vn', { v0: c.withdrawalTimestamp.slice(0, 10) })}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={c.status}
                        onChange={(e) => updateConsentStatus(c.id, e.target.value as ConsentStatus)}
                        aria-label={tx('auto.zsbme1', { v0: c.contactName })}
                        className="input-field text-xs py-1 w-44"
                      >
                        <option value="Granted">{tx('auto.179phw')}</option>
                        <option value="Pending Verification">{tx('auto.7ony7z')}</option>
                        <option value="Restricted">{tx('auto.1iznmrw')}</option>
                        <option value="Withdrawn">{tx('auto.19wvgkb')}</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {auditLogs.length === 0 && (
              <div className="p-6 text-center text-xs text-slate-500">
                {canApproveCompliance
                  ? 'No audit events recorded yet.'
                  : 'Audit log access is restricted to Administrators and Sales Managers.'}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: AUDIT EVENTS & ACCESS LOGS */}
      {tab === 'audit' && (
        <div className="enterprise-card overflow-hidden">
          <div className="p-4 border-b flex items-center justify-between">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <History className="w-4 h-4 text-indigo-600" /> {tx('auto.ogx2f7')}
            </h2>
            <span className="text-xs text-slate-500">{tx('auto.164fcgk')}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800 text-[11px] uppercase text-slate-500 border-b">
                <tr>
                  <th className="py-3 px-4">{tx('auto.bkblj7')}</th>
                  <th className="py-3 px-3">{tx('auto.1535vq0')}</th>
                  <th className="py-3 px-3">{tx('auto.1inmx8d')}</th>
                  <th className="py-3 px-3">{tx('auto.2wk0tb')}</th>
                  <th className="py-3 px-3">{tx('auto.43f6md')}</th>
                  <th className="py-3 px-4">{tx('auto.oq9m1t')}</th>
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
            {auditLogs.length === 0 && (
              <div className="p-6 text-center text-xs text-slate-500">
                {canApproveCompliance
                  ? 'No audit events recorded yet.'
                  : 'Audit log access is restricted to Administrators and Sales Managers.'}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
