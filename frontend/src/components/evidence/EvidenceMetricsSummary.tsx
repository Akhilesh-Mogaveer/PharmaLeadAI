import React from 'react';
import { tx } from '@/i18n';
import { EvidenceGraphSummary } from '@/types/evidenceGraph';
import { ShieldCheck, Zap, Award, RefreshCw } from 'lucide-react';

interface EvidenceMetricsSummaryProps {
  summary: EvidenceGraphSummary;
  score: number;
  priority: string;
  isMockFallback: boolean;
  onRefresh?: () => void;
  isLoading?: boolean;
}

export const EvidenceMetricsSummary: React.FC<EvidenceMetricsSummaryProps> = ({
  summary,
  score,
  priority,
  onRefresh,
  isLoading,
}) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
      <div className="enterprise-card p-4 flex flex-col justify-between">
        <div className="flex items-center justify-between text-slate-500 text-xs">
          <span className="font-medium">{tx('auto.1728rk4')}</span>
          <ShieldCheck className="w-4 h-4 text-teal-600" />
        </div>
        <div className="mt-2 flex items-baseline justify-between">
          <span className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
            {summary.dataCompletenessPct}%
          </span>
          <span className="text-xs text-teal-600 font-semibold">
            {summary.verifiedCount}/{summary.totalSignals} {tx('auto.1jnn2zp')}
          </span>
        </div>
      </div>

      <div className="enterprise-card p-4 flex flex-col justify-between">
        <div className="flex items-center justify-between text-slate-500 text-xs">
          <span className="font-medium">{tx('auto.1s1h2bg')}</span>
          <Zap className="w-4 h-4 text-indigo-600" />
        </div>
        <div className="mt-2 flex items-baseline justify-between">
          <span className="text-2xl font-bold font-mono text-teal-700 dark:text-teal-400">
            {score}/100
          </span>
          <span
            className={`text-xs px-2 py-0.5 rounded font-bold font-mono ${
              priority === 'Hot'
                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                : 'bg-teal-50 text-teal-700 border border-teal-200'
            }`}
          >
            {tx(`status.priority.${priority}`, { defaultValue: priority })}
          </span>
        </div>
      </div>

      <div className="enterprise-card p-4 flex flex-col justify-between">
        <div className="flex items-center justify-between text-slate-500 text-xs">
          <span className="font-medium flex items-center gap-1">
            <Award className="w-3.5 h-3.5 text-amber-600" /> {tx('auto.1o1i2rb')}
          </span>
          {onRefresh && (
            <button
              onClick={onRefresh}
              disabled={isLoading}
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
              title={tx('auto.1945si9')}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-teal-600' : ''}`} />
            </button>
          )}
        </div>
        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-2 truncate">
          {summary.keyAnchorSignal}
        </p>
      </div>
    </div>
  );
};
