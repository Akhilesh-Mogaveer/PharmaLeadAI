import React from 'react';
import { EvidenceGraphSummary } from '@/types/evidenceGraph';
import { ShieldCheck, CheckCircle2, Award, Zap, RefreshCw } from 'lucide-react';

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
  isMockFallback,
  onRefresh,
  isLoading,
}) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
      {/* 1. Evidence Signal Completeness */}
      <div className="enterprise-card p-4 flex flex-col justify-between">
        <div className="flex items-center justify-between text-slate-500 text-xs">
          <span className="font-medium">Evidence Completeness</span>
          <ShieldCheck className="w-4 h-4 text-teal-600" />
        </div>
        <div className="mt-2 flex items-baseline justify-between">
          <span className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
            {summary.dataCompletenessPct}%
          </span>
          <span className="text-xs text-teal-600 font-semibold">
            {summary.verifiedCount}/{summary.totalSignals} Verified
          </span>
        </div>
        <div className="mt-2 w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
          <div
            className="h-full bg-teal-600 rounded-full transition-all duration-500"
            style={{ width: `${summary.dataCompletenessPct}%` }}
          />
        </div>
      </div>

      {/* 2. Lead Score Contribution */}
      <div className="enterprise-card p-4 flex flex-col justify-between">
        <div className="flex items-center justify-between text-slate-500 text-xs">
          <span className="font-medium">Qualification Baseline</span>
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
            {priority} Priority
          </span>
        </div>
        <p className="text-[11px] text-slate-400 mt-1">Multi-factor deterministic weighting</p>
      </div>

      {/* 3. Signal Provenance Mix */}
      <div className="enterprise-card p-4 flex flex-col justify-between">
        <div className="flex items-center justify-between text-slate-500 text-xs">
          <span className="font-medium">Signal Provenance Mix</span>
          <CheckCircle2 className="w-4 h-4 text-blue-600" />
        </div>
        <div className="mt-2 grid grid-cols-3 gap-1 text-center font-mono text-xs">
          <div className="p-1 rounded bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800">
            <span className="text-emerald-700 dark:text-emerald-300 font-bold block">{summary.verifiedCount}</span>
            <span className="text-[9px] text-emerald-800 dark:text-emerald-400">Verified</span>
          </div>
          <div className="p-1 rounded bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800">
            <span className="text-blue-700 dark:text-blue-300 font-bold block">{summary.corroboratedCount}</span>
            <span className="text-[9px] text-blue-800 dark:text-blue-400">Corroborated</span>
          </div>
          <div className="p-1 rounded bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800">
            <span className="text-purple-700 dark:text-purple-300 font-bold block">{summary.inferredCount}</span>
            <span className="text-[9px] text-purple-800 dark:text-purple-400">Inferred</span>
          </div>
        </div>
        <p className="text-[10px] text-slate-400 mt-1">Grounded in registry publications</p>
      </div>

      {/* 4. Anchor Evidence Signal */}
      <div className="enterprise-card p-4 flex flex-col justify-between">
        <div className="flex items-center justify-between text-slate-500 text-xs">
          <span className="font-medium flex items-center gap-1">
            <Award className="w-3.5 h-3.5 text-amber-600" /> Key Anchor Evidence
          </span>
          {onRefresh && (
            <button
              onClick={onRefresh}
              disabled={isLoading}
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
              title="Refresh Evidence Graph"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-teal-600' : ''}`} />
            </button>
          )}
        </div>
        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-2 line-clamp-2">
          {summary.keyAnchorSignal}
        </p>
        <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
          <span>Synced: {summary.lastVerifiedAt}</span>
          {isMockFallback && (
            <span className="font-mono text-amber-600 dark:text-amber-400 font-medium">Demonstration Adapter</span>
          )}
        </div>
      </div>
    </div>
  );
};
