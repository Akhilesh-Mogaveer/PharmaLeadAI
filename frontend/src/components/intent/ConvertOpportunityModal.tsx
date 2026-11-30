import React, { useState } from 'react';
import { IntentSignal } from '@/types/intentRadar';
import { Representative } from '@/types/representative';
import { X, Kanban, Sparkles, AlertCircle } from 'lucide-react';
import { formatINR } from '@/utils/formatters';

interface ConvertOpportunityModalProps {
  signal: IntentSignal | null;
  representatives: Representative[];
  onClose: () => void;
  onConvert: (
    signalId: string,
    payload: {
      estimatedValueLakhs: number;
      productInterest: string;
      assignedRepId: string;
      initialStageNote: string;
    }
  ) => Promise<void>;
}

export const ConvertOpportunityModal: React.FC<ConvertOpportunityModalProps> = ({
  signal,
  representatives,
  onClose,
  onConvert,
}) => {
  if (!signal) return null;

  const [valueLakhs, setValueLakhs] = useState(signal.inferred.estimatedBudgetINR || 60);
  const [productInterest, setProductInterest] = useState(signal.inferred.targetProductCategory);
  const [assignedRepId, setAssignedRepId] = useState(representatives[0]?.id || 'REP-01');
  const [note, setNote] = useState(
    `Converted from Buying Intent Radar signal: ${signal.headline} (${signal.observed.sourceName}).`
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await onConvert(signal.id, {
        estimatedValueLakhs: Number(valueLakhs),
        productInterest,
        assignedRepId,
        initialStageNote: note,
      });
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full p-6 shadow-elevated space-y-4"
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Kanban className="w-4 h-4 text-teal-600" />
              Convert Signal to Commercial Opportunity
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Initialize pipeline tracking for <strong>{signal.organizationName}</strong>.
            </p>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Signal Context Pill */}
        <div className="p-3 rounded-lg bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 text-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-indigo-900 dark:text-indigo-200">
              {signal.category}
            </span>
            <span className="font-mono font-bold text-indigo-700 dark:text-indigo-400">
              Intent Score: {signal.inferred.intentScore}/100
            </span>
          </div>
          <p className="text-slate-600 dark:text-slate-300 font-medium">{signal.headline}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold mb-1">Target Product Line</label>
            <input
              required
              value={productInterest}
              onChange={(e) => setProductInterest(e.target.value)}
              className="input-field text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Estimated Value (INR Lakhs)</label>
              <input
                type="number"
                min={1}
                required
                value={valueLakhs}
                onChange={(e) => setValueLakhs(Number(e.target.value))}
                className="input-field text-xs font-mono font-bold"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Assigned Specialist</label>
              <select
                value={assignedRepId}
                onChange={(e) => setAssignedRepId(e.target.value)}
                className="input-field text-xs"
              >
                {representatives.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.city} • {r.primarySpecialty})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1">Initial Pipeline Transition Audit Note</label>
            <textarea
              rows={2}
              required
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="input-field text-xs"
            />
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="btn-secondary text-xs py-1.5">
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-teal text-xs py-1.5 flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {isSubmitting ? 'Creating...' : 'Create Pipeline Opportunity'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
