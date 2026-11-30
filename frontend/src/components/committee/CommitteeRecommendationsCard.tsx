import React from 'react';
import { CommitteeRecommendation, StakeholderRole } from '@/types/buyingCommittee';
import {
  Lightbulb,
  AlertTriangle,
  ShieldAlert,
  ArrowRight,
  UserPlus,
  CheckCircle2,
} from 'lucide-react';

interface CommitteeRecommendationsCardProps {
  recommendations: CommitteeRecommendation[];
  onActionClick: (rec: CommitteeRecommendation) => void;
}

export const CommitteeRecommendationsCard: React.FC<CommitteeRecommendationsCardProps> = ({
  recommendations,
  onActionClick,
}) => {
  if (recommendations.length === 0) {
    return (
      <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
        <span>No critical committee gaps detected. All mandatory decision makers are covered.</span>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-3.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 flex items-center justify-center text-amber-600 dark:text-amber-400">
            <Lightbulb className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Backend Committee Intelligence & Gaps
            </h4>
            <p className="text-xs text-slate-500">
              Prescriptive guidance to de-risk commercial approval milestones.
            </p>
          </div>
        </div>

        <span className="font-mono text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
          {recommendations.length} Recommendations
        </span>
      </div>

      <div className="space-y-3 pt-1">
        {recommendations.map((rec) => {
          const isHigh = rec.severity === 'High';
          return (
            <div
              key={rec.id}
              className={`p-3.5 rounded-xl border text-xs space-y-2 transition-colors ${
                isHigh
                  ? 'bg-rose-50/40 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/60'
                  : 'bg-amber-50/40 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/60'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full ${
                      isHigh
                        ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                    }`}
                  >
                    {rec.severity} Severity
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                    {rec.type}
                  </span>
                </div>

                {rec.targetRole && (
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Target: {rec.targetRole}
                  </span>
                )}
              </div>

              <div>
                <h5 className="font-bold text-slate-900 dark:text-white text-xs">{rec.title}</h5>
                <p className="text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                  {rec.rationale}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 border-t border-slate-200/60 dark:border-slate-800/80">
                <p className="text-[11px] font-medium text-slate-800 dark:text-slate-200">
                  <strong className="text-teal-700 dark:text-teal-400">Action:</strong>{' '}
                  {rec.suggestedAction}
                </p>

                <button
                  onClick={() => onActionClick(rec)}
                  className="btn-teal text-xs py-1 px-2.5 shrink-0 flex items-center gap-1 self-start sm:self-auto"
                >
                  <UserPlus className="w-3.5 h-3.5" /> Execute Action
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
