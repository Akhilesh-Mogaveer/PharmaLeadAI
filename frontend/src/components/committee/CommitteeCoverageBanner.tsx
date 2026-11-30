import React from 'react';
import { tx } from '@/i18n';
import { CommitteeCoverage, StakeholderRole } from '@/types/buyingCommittee';
import { CommitteeRoleBadge } from './CommitteeRoleBadge';
import {
  ShieldAlert,
  ShieldCheck,
  AlertCircle,
  PlusCircle,
  CheckCircle2,
  Clock,
} from 'lucide-react';

interface CommitteeCoverageBannerProps {
  coverage: CommitteeCoverage;
  onAddRoleClick?: (role?: StakeholderRole) => void;
}

export const CommitteeCoverageBanner: React.FC<CommitteeCoverageBannerProps> = ({
  coverage,
  onAddRoleClick,
}) => {
  const isHealthy = coverage.coveragePercentage >= 80 && coverage.missingRoles.length === 0;
  const isWarning = coverage.riskLevel === 'High' || coverage.coveragePercentage < 60;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-4">
      {/* Top Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`w-12 h-12 rounded-xl flex items-center justify-center font-mono font-bold text-lg ${
              isHealthy
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                : isWarning
                ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400 border border-rose-200 dark:border-rose-800'
                : 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-400 border border-teal-200 dark:border-teal-800'
            }`}
          >
            {coverage.coveragePercentage}%
          </div>

          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {tx('auto.1kqlpra')}
              </h3>
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                  coverage.riskLevel === 'Low'
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                    : coverage.riskLevel === 'Medium'
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                    : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                }`}
              >
                {tx('auto.mfxm3u', { v0: coverage.riskLevel })}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">{coverage.summaryText}</p>
          </div>
        </div>

        {/* Counts summary pills */}
        <div className="flex items-center gap-2.5 text-xs">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span className="font-semibold">{coverage.verifiedStakeholdersCount}</span> {tx('auto.1jnn2zp')}
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            <span className="font-semibold">{coverage.pendingVerificationCount}</span> {tx('auto.e8nfto')}
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-slate-100 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
        <div
          className={`h-full transition-all duration-500 rounded-full ${
            isHealthy
              ? 'bg-emerald-500'
              : isWarning
              ? 'bg-rose-500'
              : 'bg-teal-500'
          }`}
          style={{ width: `${coverage.coveragePercentage}%` }}
        />
      </div>

      {/* Roles Mapping Matrix Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
        {/* Identified Roles */}
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              {tx('auto.phx8uh', { v0: coverage.identifiedRoles.length })}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {coverage.identifiedRoles.length === 0 ? (
              <span className="text-xs text-slate-400 italic">{tx('auto.l3kapo')}</span>
            ) : (
              coverage.identifiedRoles.map((role) => (
                <CommitteeRoleBadge key={role} role={role} size="sm" />
              ))
            )}
          </div>
        </div>

        {/* Missing Roles */}
        <div className="p-3 rounded-lg bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200/80 dark:border-rose-900/60 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-800 dark:text-rose-300 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
              {tx('auto.1wy0tg6', { v0: coverage.missingRoles.length })}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {coverage.missingRoles.length === 0 ? (
              <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                {tx('auto.5ab1c5')}
              </span>
            ) : (
              coverage.missingRoles.map((role) => (
                <button
                  key={role}
                  onClick={() => onAddRoleClick?.(role)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-400 border border-rose-300 dark:border-rose-800 hover:bg-rose-100 transition-colors shadow-2xs"
                  title={tx('auto.17ik4z', { v0: role })}
                >
                  <PlusCircle className="w-3 h-3 text-rose-600" />
                  {tx('auto.cjfdf9', { v0: role })}
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
