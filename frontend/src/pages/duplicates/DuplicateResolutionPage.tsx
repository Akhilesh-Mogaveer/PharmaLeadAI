import React, { useState } from 'react';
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Duplicate Resolution & Entity Stewardship
          </h1>
          <p className="text-sm text-slate-500">
            Human-in-the-loop comparison before consolidating hospital, lab, or distributor inquiries. Records are never auto-merged.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
            {pendingGroups.length} Pending Human Review
          </span>
          <span className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
            {resolvedGroups.length} Resolved
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left List of Duplicate Groups */}
        <div className="lg:col-span-4 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Candidate Duplicate Groups
          </p>
          {duplicates.map((grp) => {
            const pLead = leads.find((l) => l.id === grp.primaryLeadId);
            const isSelected = grp.id === activeGroup?.id;
            return (
              <button
                key={grp.id}
                onClick={() => setSelectedId(grp.id)}
                className={`w-full text-left enterprise-card p-4 transition-all ${
                  isSelected ? 'ring-2 ring-teal-600 border-teal-600' : 'hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-slate-500">{grp.id}</span>
                  <span
                    className={`font-mono text-xs px-2 py-0.5 rounded font-bold ${
                      grp.status === 'Pending Review'
                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                        : 'bg-teal-50 text-teal-700 border border-teal-200'
                    }`}
                  >
                    {grp.similarityPct}% Match • {grp.status}
                  </span>
                </div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white mt-2">
                  {pLead?.organizationName || grp.conflictingFields[0]?.primaryValue}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  vs. {grp.conflictingFields[0]?.candidateValue}
                </p>
                <p className="text-[11px] text-slate-400 mt-2 line-clamp-2">{grp.detectedReason}</p>
              </button>
            );
          })}
        </div>

        {/* Right Comparison Workspace */}
        {activeGroup && (
          <div className="lg:col-span-8 enterprise-card p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <GitMerge className="w-4 h-4 text-amber-600" />
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Side-by-Side Entity Comparison ({activeGroup.similarityPct}% Similarity)
                  </h2>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">{activeGroup.detectedReason}</p>
              </div>
              {primaryLead && (
                <button
                  onClick={() => navigate(`/leads/${primaryLead.id}`)}
                  className="btn-secondary text-xs shrink-0"
                >
                  Open Golden Record <ExternalLink className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Matching Signals */}
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400 mb-2">
                Exact & Fuzzy Matching Signals
              </p>
              <div className="flex flex-wrap gap-2">
                {activeGroup.matchingFields.map((mf) => (
                  <span
                    key={mf}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800 text-xs font-medium"
                  >
                    <CheckCircle2 className="w-3 h-3" /> {mf}
                  </span>
                ))}
              </div>
            </div>

            {/* Record Headers */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-teal-500/40">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-teal-700 dark:text-teal-400 uppercase tracking-wider text-[10px]">
                    Original Golden Record
                  </span>
                  <span className="font-mono font-semibold">{activeGroup.primaryLeadId}</span>
                </div>
                <p className="text-sm font-bold text-slate-900 dark:text-white mt-1">
                  {primaryLead?.organizationName || activeGroup.conflictingFields[0]?.primaryValue}
                </p>
                <p className="text-slate-500 mt-0.5">
                  Score: {primaryLead?.qualificationScore ?? 92}/100 • Rep:{' '}
                  {primaryLead?.assignedRepName || 'Assigned'}
                </p>
              </div>

              <div className="p-3.5 rounded-lg bg-amber-50/50 dark:bg-amber-950/20 border border-amber-300/70">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-amber-800 dark:text-amber-300 uppercase tracking-wider text-[10px]">
                    Quarantined Candidate Duplicate
                  </span>
                  <span className="font-mono font-semibold">{activeGroup.candidateLeadId}</span>
                </div>
                <p className="text-sm font-bold text-slate-900 dark:text-white mt-1">
                  {candidateLead?.organizationName || activeGroup.conflictingFields[0]?.candidateValue}
                </p>
                <p className="text-slate-500 mt-0.5">
                  Status: {candidateLead ? candidateLead.status : activeGroup.status}
                </p>
              </div>
            </div>

            {/* Conflicting Field Table */}
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="py-2.5 px-3">Conflicting Attribute</th>
                    <th className="py-2.5 px-3">Original Record ({activeGroup.primaryLeadId})</th>
                    <th className="py-2.5 px-3">Candidate Duplicate ({activeGroup.candidateLeadId})</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {activeGroup.conflictingFields.map((cf) => (
                    <tr key={cf.field}>
                      <td className="py-2.5 px-3 font-semibold text-slate-700 dark:text-slate-300">
                        {cf.field}
                      </td>
                      <td className="py-2.5 px-3 text-teal-800 dark:text-teal-300 font-medium bg-teal-50/30 dark:bg-teal-950/20">
                        {cf.primaryValue}
                      </td>
                      <td className="py-2.5 px-3 text-amber-900 dark:text-amber-200 bg-amber-50/30 dark:bg-amber-950/20">
                        {cf.candidateValue}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Resolution Actions */}
            {activeGroup.status === 'Pending Review' ? (
              <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                  <span>Policy: Human confirmation step required before record consolidation.</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => resolveDuplicateGroup(activeGroup.id, 'Deferred', false)}
                    className="btn-secondary text-xs"
                  >
                    <Clock className="w-3.5 h-3.5" /> Review Later
                  </button>
                  <button
                    onClick={() => resolveDuplicateGroup(activeGroup.id, 'False Positive', false)}
                    className="btn-secondary text-xs"
                  >
                    Mark False Positive
                  </button>
                  <button
                    onClick={() => resolveDuplicateGroup(activeGroup.id, 'Kept Separate', false)}
                    className="btn-secondary text-xs"
                  >
                    <Split className="w-3.5 h-3.5" /> Keep Separate
                  </button>
                  <button
                    onClick={() => setConfirmMergeGroup(activeGroup)}
                    className="btn-teal text-xs"
                  >
                    <GitMerge className="w-3.5 h-3.5" /> Confirm & Merge Records
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-xs text-teal-900 dark:text-teal-200">
                Resolution recorded: <strong>{activeGroup.status}</strong> by {activeGroup.resolvedBy} at{' '}
                {activeGroup.resolvedAt}.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Mandatory Human Merge Confirmation Modal */}
      {confirmMergeGroup && (
        <div
          className="fixed inset-0 z-50 bg-navy-950/60 flex items-center justify-center p-4"
          onClick={() => setConfirmMergeGroup(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm Golden Record Consolidation"
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl max-w-md w-full p-5 shadow-elevated space-y-4"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
                <h3 className="text-sm font-bold">Confirm Golden Record Consolidation</h3>
              </div>
              <button onClick={() => setConfirmMergeGroup(null)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              You are confirming that <strong>{confirmMergeGroup.candidateLeadId}</strong> (
              {confirmMergeGroup.conflictingFields[0]?.candidateValue}) is a duplicate of golden record{' '}
              <strong>{confirmMergeGroup.primaryLeadId}</strong> (
              {confirmMergeGroup.conflictingFields[0]?.primaryValue}). Secondary procurement notes will be preserved in the golden record audit log.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setConfirmMergeGroup(null)} className="btn-secondary text-xs">
                Cancel
              </button>
              <button
                onClick={() => {
                  resolveDuplicateGroup(confirmMergeGroup.id, 'Merged', true);
                  setConfirmMergeGroup(null);
                }}
                className="btn-teal text-xs"
              >
                Confirm Human Merge
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
