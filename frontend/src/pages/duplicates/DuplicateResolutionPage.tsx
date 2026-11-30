import React, { useState } from 'react';
import { tx } from '@/i18n';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import {
  GitMerge,
  CheckCircle2,
  AlertTriangle,
  Split,
  Clock,
  ShieldAlert,
  ExternalLink,
  X,
} from 'lucide-react';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import { DuplicateCandidateGroup } from '@/types';

export const DuplicateResolutionPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { duplicates, leads, resolveDuplicateGroup } = usePharmaLead();

  const pendingGroups = duplicates.filter((d) => d.status === 'Pending Review');
  const resolvedGroups = duplicates.filter((d) => d.status !== 'Pending Review');

  const [selectedId, setSelectedId] = useState<string>(pendingGroups[0]?.id || duplicates[0]?.id || '');
  const [confirmMergeGroup, setConfirmMergeGroup] = useState<DuplicateCandidateGroup | null>(null);

  const activeGroup =
    duplicates.find((d) => d.id === selectedId) || pendingGroups[0] || duplicates[0];

  const primaryLead = leads.find((l) => l.id === activeGroup?.primaryLeadId);
  const candidateLead = leads.find((l) => l.id === activeGroup?.candidateLeadId);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="eyebrow mb-1.5">{t('nav.groups.intelligence')}</p>
          <h1 className="page-title">{t('pages.duplicates.title')}</h1>
          <p className="page-subtitle">{t('pages.duplicates.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            {tx('auto.qzwr5o', { v0: pendingGroups.length })}
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
            {tx('auto.14x1pvp', { v0: resolvedGroups.length })}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Candidate List */}
        <div className="lg:col-span-4 space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {tx('auto.ownhg4', { v0: duplicates.length })}
          </p>
          {duplicates.map((grp) => {
            const pLead = leads.find((l) => l.id === grp.primaryLeadId);
            const isSelected = grp.id === activeGroup?.id;
            return (
              <button
                key={grp.id}
                onClick={() => setSelectedId(grp.id)}
                className={`w-full text-left enterprise-card p-3.5 transition-all ${
                  isSelected
                    ? 'border-teal-600 ring-1 ring-teal-600'
                    : 'hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-slate-400">{grp.id}</span>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full ${
                      grp.status === 'Pending Review'
                        ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    }`}
                  >
                    {grp.similarityPct}% · {grp.status === 'Pending Review' ? tx('auto.e8nfto') : tx(`status.dup.${grp.status}`, { defaultValue: grp.status })}
                  </span>
                </div>
                <p className="text-[13px] font-semibold text-slate-900 dark:text-white mt-1.5 truncate">
                  {pLead?.organizationName || grp.conflictingFields[0]?.primaryValue}
                </p>
                <p className="text-xs text-slate-500 truncate mt-0.5">
                  vs. {grp.conflictingFields[0]?.candidateValue}
                </p>
              </button>
            );
          })}
        </div>

        {/* Right Comparison Panel */}
        {activeGroup && (
          <div className="lg:col-span-8 enterprise-card p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="section-title">
                    {tx('auto.l33l73')}
                  </h2>
                  <span className="font-mono text-xs px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 font-semibold">
                    {tx('auto.11svo0j', { v0: activeGroup.similarityPct })}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">{activeGroup.detectedReason}</p>
              </div>
              {primaryLead && (
                <button
                  onClick={() => navigate(`/leads/${primaryLead.id}`)}
                  className="btn-secondary text-xs shrink-0 py-1.5"
                >
                  {tx('auto.162dedb')} <ExternalLink className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Subtle Matching Signal Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-500 mr-1">{tx('auto.1pq4nm6')}</span>
              {activeGroup.matchingFields.map((mf) => (
                <span
                  key={mf}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 text-[11px] font-medium"
                >
                  <CheckCircle2 className="w-3 h-3" /> {mf}
                </span>
              ))}
            </div>

            {/* Golden vs Candidate Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                    {tx('auto.mu5ikp')}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">{activeGroup.primaryLeadId}</span>
                </div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                  {primaryLead?.organizationName || activeGroup.conflictingFields[0]?.primaryValue}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {tx('auto.eqzzb4', { v0: primaryLead?.qualificationScore ?? 92 })}{' '}{primaryLead?.assignedRepName || tx('auto.c1fxel')}
                </p>
              </div>

              <div className="p-3.5 rounded-lg bg-amber-50/40 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/60">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                    {tx('auto.nwrdhe')}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">{activeGroup.candidateLeadId}</span>
                </div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                  {candidateLead?.organizationName || activeGroup.conflictingFields[0]?.candidateValue}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {tx('auto.16y6l0f', { v0: candidateLead ? tx(`status.lead.${candidateLead.status}`, { defaultValue: candidateLead.status }) : tx(`status.dup.${activeGroup.status}`, { defaultValue: activeGroup.status }) })}
                </p>
              </div>
            </div>

            {/* Conflicting Fields Table */}
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 dark:bg-slate-800/60 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3">{tx('auto.1nr081h')}</th>
                    <th className="py-2.5 px-3">{tx('auto.15ylux', { v0: activeGroup.primaryLeadId })}</th>
                    <th className="py-2.5 px-3">{tx('auto.9c5mhz', { v0: activeGroup.candidateLeadId })}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {activeGroup.conflictingFields.map((cf) => (
                    <tr key={cf.field}>
                      <td className="py-2.5 px-3 font-medium text-slate-700 dark:text-slate-300">
                        {cf.field}
                      </td>
                      <td className="py-2.5 px-3 text-slate-900 dark:text-white font-medium">
                        {cf.primaryValue}
                      </td>
                      <td className="py-2.5 px-3 text-amber-900 dark:text-amber-200 bg-amber-50/40 dark:bg-amber-950/20">
                        {cf.candidateValue}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Resolution Footer */}
            {activeGroup.status === 'Pending Review' ? (
              <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800">
                <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                  {tx('auto.7qcpeb')}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => resolveDuplicateGroup(activeGroup.id, 'Deferred', false)}
                    className="btn-secondary text-xs py-1.5"
                  >
                    <Clock className="w-3.5 h-3.5" /> {tx('auto.thk7d3')}
                  </button>
                  <button
                    onClick={() => resolveDuplicateGroup(activeGroup.id, 'False Positive', false)}
                    className="btn-secondary text-xs py-1.5"
                  >
                    {tx('auto.130a2mz')}
                  </button>
                  <button
                    onClick={() => resolveDuplicateGroup(activeGroup.id, 'Kept Separate', false)}
                    className="btn-secondary text-xs py-1.5"
                  >
                    <Split className="w-3.5 h-3.5" /> {tx('auto.pls91h')}
                  </button>
                  <button
                    onClick={() => setConfirmMergeGroup(activeGroup)}
                    className="btn-teal text-xs py-1.5"
                  >
                    <GitMerge className="w-3.5 h-3.5" /> {tx('auto.1ooij59')}
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200">
                {tx('auto.1yr60qz')} <strong>{tx(`status.dup.${activeGroup.status}`, { defaultValue: activeGroup.status })}</strong> by {activeGroup.resolvedBy} ({activeGroup.resolvedAt}).
              </div>
            )}
          </div>
        )}
      </div>

      {/* Mandatory Human Merge Confirmation Modal */}
      {confirmMergeGroup && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setConfirmMergeGroup(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={tx('auto.14xto5h')}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl max-w-md w-full p-5 shadow-elevated space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {tx('auto.1otbsrk')}
                </h3>
              </div>
              <button onClick={() => setConfirmMergeGroup(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {tx('auto.z81a2a')} <strong>{confirmMergeGroup.candidateLeadId}</strong>{' '}{tx('auto.a5s72o', { v0: confirmMergeGroup.conflictingFields[0]?.candidateValue })}
              <strong>{confirmMergeGroup.primaryLeadId}</strong>{' '}{tx('auto.1i6eogi', { v0: confirmMergeGroup.conflictingFields[0]?.primaryValue })}
            </p>
            <div className="flex justify-end gap-2 pt-1">
              <button onClick={() => setConfirmMergeGroup(null)} className="btn-secondary text-xs">
                {tx('auto.ew9em3')}
              </button>
              <button
                onClick={() => {
                  resolveDuplicateGroup(confirmMergeGroup.id, 'Merged', true);
                  setConfirmMergeGroup(null);
                }}
                className="btn-teal text-xs"
              >
                {tx('auto.l6n63j')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
