import React, { useState } from 'react';
import { ComplianceFinding } from '@/types/complianceGuard';
import {
  ComplianceCategoryBadge,
  ComplianceSeverityBadge,
} from './ComplianceSeverityBadge';
import {
  Check,
  Wand2,
  AlertOctagon,
  Scale,
  ArrowRight,
  X,
  FileCheck2,
} from 'lucide-react';

interface ComplianceFindingCardProps {
  finding: ComplianceFinding;
  isSelected?: boolean;
  onSelect: () => void;
  onApplyFix: (finding: ComplianceFinding) => void;
  onDismiss: (findingId: string, reason: string) => void;
}

export const ComplianceFindingCard: React.FC<ComplianceFindingCardProps> = ({
  finding,
  isSelected,
  onSelect,
  onApplyFix,
  onDismiss,
}) => {
  const [dismissing, setDismissing] = useState(false);
  const [dismissReason, setDismissReason] = useState('');

  const isResolved = finding.status !== 'Unresolved';
  const isCritical = finding.severity === 'Critical';

  return (
    <div
      onClick={onSelect}
      className={`rounded-xl border transition-all duration-200 cursor-pointer overflow-hidden p-4 space-y-3 ${
        isResolved
          ? 'bg-slate-50/50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-60'
          : isSelected
          ? 'bg-white dark:bg-slate-900 border-indigo-500 ring-2 ring-indigo-500/20 shadow-md'
          : isCritical
          ? 'bg-rose-50/30 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/60 hover:border-rose-300 shadow-2xs'
          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shadow-2xs'
      }`}
    >
      {/* Top Badge Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <ComplianceCategoryBadge category={finding.category} size="sm" />
          <ComplianceSeverityBadge severity={finding.severity} />
        </div>

        <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
          {finding.regulatoryCode}
        </span>
      </div>

      {/* Problematic Text Excerpt */}
      {finding.problematicText ? (
        <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs">
          <span className="text-[10px] uppercase font-bold text-rose-800 dark:text-rose-300 block mb-0.5">
            Flagged Text in Draft:
          </span>
          <p className="font-mono text-rose-900 dark:text-rose-200 text-xs font-semibold">
            "{finding.problematicText}"
          </p>
        </div>
      ) : (
        <div className="p-2 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300">
          <span className="font-bold">Missing Content Violation:</span> Mandatory disclaimer clause is absent from the communication body.
        </div>
      )}

      {/* Regulatory Explanation */}
      <div className="text-xs space-y-1">
        <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
          {finding.explanation}
        </p>
      </div>

      {/* Suggested Correction Box with 1-Click Fix Button */}
      {finding.suggestedCorrection && finding.status === 'Unresolved' && (
        <div className="p-3 rounded-lg bg-teal-50/60 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-teal-900 dark:text-teal-300 flex items-center gap-1 text-[11px] uppercase tracking-wider">
              <Wand2 className="w-3.5 h-3.5 text-teal-600" />
              Suggested Regulatory Fix
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onApplyFix(finding);
              }}
              className="btn-teal text-xs py-1 px-2.5 font-semibold flex items-center gap-1 shadow-2xs"
            >
              <Check className="w-3.5 h-3.5" /> Apply Suggested Fix
            </button>
          </div>
          <p className="font-mono text-[11px] text-teal-950 dark:text-teal-200 bg-white dark:bg-slate-900 p-2 rounded border border-teal-100 dark:border-teal-900">
            "{finding.suggestedCorrection}"
          </p>
        </div>
      )}

      {/* Resolution State Tag or Dismiss Option */}
      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
        {finding.status === 'Applied' ? (
          <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 text-xs">
            <Check className="w-3.5 h-3.5" /> Suggested Correction Applied
          </span>
        ) : finding.status === 'Dismissed' ? (
          <span className="text-slate-400 text-xs italic">
            Dismissed: {finding.dismissalReason || 'Documented exception'}
          </span>
        ) : (
          <div className="flex items-center justify-between w-full">
            <span className="text-[11px] text-slate-400">
              {isCritical ? 'Blocker must be resolved prior to submission' : 'Requires resolution or justification'}
            </span>

            {!dismissing ? (
              !isCritical && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setDismissing(true);
                  }}
                  className="text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-300 underline"
                >
                  Dismiss with Reason
                </button>
              )
            ) : (
              <div
                onClick={(e) => e.stopPropagation()}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={dismissReason}
                  onChange={(e) => setDismissReason(e.target.value)}
                  placeholder="Justification note..."
                  className="input-field py-0.5 text-xs w-40"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (dismissReason.trim()) {
                      onDismiss(finding.id, dismissReason.trim());
                      setDismissing(false);
                    }
                  }}
                  className="btn-secondary text-[11px] py-0.5 px-2"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setDismissing(false)}
                  className="p-1 text-slate-400"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
