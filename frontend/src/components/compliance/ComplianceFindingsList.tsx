import React, { useState } from 'react';
import { tx } from '@/i18n';
import {
  ComplianceFinding,
  ComplianceFindingCategory,
} from '@/types/complianceGuard';
import { ComplianceFindingCard } from './ComplianceFindingCard';
import {
  ShieldAlert,
  ShieldCheck,
  AlertOctagon,
  Filter,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

interface ComplianceFindingsListProps {
  findings: ComplianceFinding[];
  complianceScore: number;
  overallRisk: 'Low' | 'Medium' | 'High' | 'Critical';
  selectedFindingId: string | null;
  onSelectFinding: (id: string) => void;
  onApplyFix: (finding: ComplianceFinding) => void;
  onDismiss: (findingId: string, reason: string) => void;
}

export const ComplianceFindingsList: React.FC<ComplianceFindingsListProps> = ({
  findings,
  complianceScore,
  overallRisk,
  selectedFindingId,
  onSelectFinding,
  onApplyFix,
  onDismiss,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'All' | ComplianceFindingCategory>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Unresolved' | 'Resolved'>('Unresolved');

  const unresolvedCount = findings.filter((f) => f.status === 'Unresolved').length;
  const criticalCount = findings.filter((f) => f.status === 'Unresolved' && f.severity === 'Critical').length;
  const majorCount = findings.filter((f) => f.status === 'Unresolved' && f.severity === 'Major').length;

  const filteredFindings = findings.filter((f) => {
    if (categoryFilter !== 'All' && f.category !== categoryFilter) return false;
    if (statusFilter === 'Unresolved' && f.status !== 'Unresolved') return false;
    if (statusFilter === 'Resolved' && f.status === 'Unresolved') return false;
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Top Health Metric Banner */}
      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center font-mono font-bold text-lg ${
                complianceScore >= 90
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                  : complianceScore >= 60
                  ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400 border border-amber-200 dark:border-amber-800'
                  : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400 border border-rose-200 dark:border-rose-800'
              }`}
            >
              {complianceScore}
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  {tx('auto.24t69h')}
                </h4>
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    overallRisk === 'Low'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      : overallRisk === 'Medium'
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                      : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                  }`}
                >
                  {tx('auto.mfxm3u', { v0: overallRisk })}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {unresolvedCount === 0
                  ? tx('auto.rpnr30')
                  : tx('auto.100h70s', { v0: unresolvedCount })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <div className="px-2.5 py-1 rounded-md bg-rose-50 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200 dark:border-rose-900 font-medium">
              <span className="font-bold">{criticalCount}</span> {tx('auto.1towfs3')}
            </div>
            <div className="px-2.5 py-1 rounded-md bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-900 font-medium">
              <span className="font-bold">{majorCount}</span> {tx('auto.1ouiwmi')}
            </div>
          </div>
        </div>

        {/* Progress bar */}
        <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-300 rounded-full ${
              complianceScore >= 90
                ? 'bg-emerald-500'
                : complianceScore >= 60
                ? 'bg-amber-500'
                : 'bg-rose-500'
            }`}
            style={{ width: `${complianceScore}%` }}
          />
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-xs">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {(
            [
              { id: 'Unresolved', get label() { return tx('auto.hlef1z', { v0: unresolvedCount }); } },
              { id: 'Resolved', get label() { return tx('auto.1bwyqu2', { v0: findings.length - unresolvedCount }); } },
              { id: 'All', get label() { return tx('auto.1g4b19l', { v0: findings.length }); } },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                statusFilter === tab.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <select
          value={categoryFilter}
          onChange={(e) =>
            setCategoryFilter(e.target.value as 'All' | ComplianceFindingCategory)
          }
          className="input-field py-1 text-xs max-w-xs font-medium"
        >
          <option value="All">{tx('auto.1qi91y1')}</option>
          <option value="Unsupported product claims">{tx('auto.1vm3s30')}</option>
          <option value="Unapproved promotional wording">{tx('auto.b7ytpt')}</option>
          <option value="Potentially misleading statements">{tx('auto.1s9dhxt')}</option>
          <option value="Inconsistent product information">{tx('auto.16r26un')}</option>
          <option value="Missing required disclaimers">{tx('auto.d6n9k4')}</option>
          <option value="Missing supporting documents">{tx('auto.utg2we')}</option>
        </select>
      </div>

      {/* Findings List */}
      {filteredFindings.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-400 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2 opacity-80" />
          <p className="font-semibold text-slate-700 dark:text-slate-300">
            {tx('auto.a08un4')}
          </p>
          <p className="text-slate-500 mt-0.5">
            {unresolvedCount === 0
              ? tx('auto.dvgmip')
              : tx('auto.stz1bb')}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredFindings.map((f) => (
            <ComplianceFindingCard
              key={f.id}
              finding={f}
              isSelected={f.id === selectedFindingId}
              onSelect={() => onSelectFinding(f.id)}
              onApplyFix={onApplyFix}
              onDismiss={onDismiss}
            />
          ))}
        </div>
      )}
    </div>
  );
};
