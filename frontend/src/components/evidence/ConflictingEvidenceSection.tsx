import React, { useState } from 'react';
import { ConflictingEvidenceItem } from '@/types/evidenceGraph';
import { ConfidenceBadge } from './EvidenceCategoryBadge';
import { AlertTriangle, CheckCircle2, Scale, ExternalLink, ChevronDown, ChevronUp } from 'lucide-react';

interface ConflictingEvidenceSectionProps {
  conflicts: ConflictingEvidenceItem[];
  onResolveConflict?: (conflictId: string, acceptedClaim: 'A' | 'B') => void;
}

export const ConflictingEvidenceSection: React.FC<ConflictingEvidenceSectionProps> = ({
  conflicts,
  onResolveConflict,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [resolvedIds, setResolvedIds] = useState<Record<string, 'A' | 'B'>>({});

  if (!conflicts || conflicts.length === 0) {
    return (
      <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-semibold text-emerald-900 dark:text-emerald-200">
            Zero Conflicting Signals Detected
          </span>
          <span className="text-emerald-700 dark:text-emerald-300">
            — All evidentiary publications and public gazettes corroborate without discrepancy.
          </span>
        </div>
      </div>
    );
  }

  const handleResolve = (id: string, claim: 'A' | 'B') => {
    setResolvedIds((prev) => ({ ...prev, [id]: claim }));
    if (onResolveConflict) {
      onResolveConflict(id, claim);
    }
  };

  return (
    <div className="enterprise-card border-amber-300 dark:border-amber-800 bg-amber-50/20 dark:bg-amber-950/20 overflow-hidden">
      {/* Header Banner */}
      <div
        onClick={() => setCollapsed(!collapsed)}
        className="p-4 flex items-center justify-between cursor-pointer border-b border-amber-200 dark:border-amber-900 bg-amber-50/80 dark:bg-amber-950/40 hover:bg-amber-100/50 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-amber-500 text-white">
            <Scale className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-200">
                Conflicting Evidence & Data Discrepancy Surveillance
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-200 font-mono text-[10px] font-bold">
                {conflicts.length} Unresolved Conflicts
              </span>
            </div>
            <p className="text-xs text-amber-800/90 dark:text-amber-300 mt-0.5">
              Mismatches detected across multiple state registries, clinical trial filings, or procurement bulletins.
            </p>
          </div>
        </div>

        <button className="text-amber-700 dark:text-amber-300 p-1">
          {collapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
        </button>
      </div>

      {!collapsed && (
        <div className="p-4 space-y-4">
          {conflicts.map((item) => {
            const isResolved = Boolean(resolvedIds[item.id]);
            const accepted = resolvedIds[item.id];

            return (
              <div
                key={item.id}
                className="p-4 rounded-lg bg-white dark:bg-slate-900 border border-amber-200/80 dark:border-amber-800/60 shadow-sm space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      Field: {item.field}
                    </span>
                  </div>
                  <span className="text-[11px] text-rose-700 dark:text-rose-400 font-medium">
                    ⚠️ {item.discrepancyImpact}
                  </span>
                </div>

                {/* Side-by-Side Supporting Claims */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  {/* Claim A */}
                  <div
                    className={`p-3 rounded-lg border transition-all ${
                      accepted === 'A'
                        ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="font-semibold text-slate-700 dark:text-slate-300 uppercase text-[10px]">
                        Primary Registry Record (Source A)
                      </span>
                      <ConfidenceBadge level={item.claimA.confidence} />
                    </div>
                    <p className="font-bold text-slate-900 dark:text-white text-sm">
                      "{item.claimA.value}"
                    </p>
                    <p className="text-slate-500 mt-1 flex items-center gap-1 text-[11px]">
                      <ExternalLink className="w-3 h-3 text-slate-400" />
                      {item.claimA.source}
                    </p>
                    <span className="text-[10px] text-slate-400 block mt-1">
                      Published: {item.claimA.timestamp}
                    </span>

                    <div className="mt-2.5 pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-end">
                      <button
                        onClick={() => handleResolve(item.id, 'A')}
                        className={`text-xs px-2.5 py-1 rounded font-medium transition-colors ${
                          accepted === 'A'
                            ? 'bg-emerald-600 text-white'
                            : 'btn-secondary text-[11px] py-1'
                        }`}
                      >
                        {accepted === 'A' ? '✓ Accepted as Authoritative' : 'Accept Source A'}
                      </button>
                    </div>
                  </div>

                  {/* Claim B */}
                  <div
                    className={`p-3 rounded-lg border transition-all ${
                      accepted === 'B'
                        ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="font-semibold text-slate-700 dark:text-slate-300 uppercase text-[10px]">
                        Discrepant Gazette Notice (Source B)
                      </span>
                      <ConfidenceBadge level={item.claimB.confidence} />
                    </div>
                    <p className="font-bold text-slate-900 dark:text-white text-sm">
                      "{item.claimB.value}"
                    </p>
                    <p className="text-slate-500 mt-1 flex items-center gap-1 text-[11px]">
                      <ExternalLink className="w-3 h-3 text-slate-400" />
                      {item.claimB.source}
                    </p>
                    <span className="text-[10px] text-slate-400 block mt-1">
                      Published: {item.claimB.timestamp}
                    </span>

                    <div className="mt-2.5 pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-end">
                      <button
                        onClick={() => handleResolve(item.id, 'B')}
                        className={`text-xs px-2.5 py-1 rounded font-medium transition-colors ${
                          accepted === 'B'
                            ? 'bg-emerald-600 text-white'
                            : 'btn-secondary text-[11px] py-1'
                        }`}
                      >
                        {accepted === 'B' ? '✓ Accepted as Authoritative' : 'Accept Source B'}
                      </button>
                    </div>
                  </div>
                </div>

                {isResolved && (
                  <div className="p-2 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs flex items-center justify-between">
                    <span>
                      ✓ Resolution recorded: <strong>Source {accepted}</strong> marked as authoritative for lead qualification calculation.
                    </span>
                    <button
                      onClick={() => {
                        const next = { ...resolvedIds };
                        delete next[item.id];
                        setResolvedIds(next);
                      }}
                      className="text-[11px] underline text-emerald-700"
                    >
                      Undo
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
