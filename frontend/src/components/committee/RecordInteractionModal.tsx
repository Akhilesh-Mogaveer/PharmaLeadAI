import React, { useState, useEffect } from 'react';
import {
  Stakeholder,
  InteractionType,
  InteractionOutcome,
  RecordInteractionPayload,
} from '@/types/buyingCommittee';
import { X, MessageSquare, AlertCircle } from 'lucide-react';

interface RecordInteractionModalProps {
  open: boolean;
  stakeholders: Stakeholder[];
  preselectedStakeholderId?: string | null;
  onClose: () => void;
  onSubmit: (payload: RecordInteractionPayload) => Promise<void>;
}

const INTERACTION_TYPES: InteractionType[] = [
  'Clinical Demo',
  'Formulary Presentation',
  'Commercial Negotiation',
  'Procurement Review',
  'Informal 1:1',
  'Email Exchange',
];

const OUTCOMES: InteractionOutcome[] = [
  'Positive',
  'Neutral',
  'Action Needed',
  'Objection Raised',
];

export const RecordInteractionModal: React.FC<RecordInteractionModalProps> = ({
  open,
  stakeholders,
  preselectedStakeholderId,
  onClose,
  onSubmit,
}) => {
  const [stakeholderId, setStakeholderId] = useState<string>('');
  const [type, setType] = useState<InteractionType>('Clinical Demo');
  const [date, setDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [outcome, setOutcome] = useState<InteractionOutcome>('Positive');
  const [nextStep, setNextStep] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedStakeholderId) {
      setStakeholderId(preselectedStakeholderId);
    } else if (stakeholders.length > 0) {
      setStakeholderId(stakeholders[0].id);
    }
    setNotes('');
    setNextStep('');
    setError(null);
  }, [preselectedStakeholderId, stakeholders, open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stakeholderId) {
      setError('Please select a stakeholder.');
      return;
    }
    if (!notes.trim()) {
      setError('Please provide notes or a summary of this interaction.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await onSubmit({
        stakeholderId,
        type,
        date,
        notes: notes.trim(),
        outcome,
        nextStep: nextStep.trim() || undefined,
      });
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to record interaction');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-elevated border border-slate-200 dark:border-slate-800 p-6 space-y-5 animate-in fade-in zoom-in-95 duration-150"
      >
        <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Stakeholder Touchpoint
            </span>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              Log Committee Interaction
            </h3>
            <p className="text-xs text-slate-500">
              Record touchpoints, responses, objections, and next commercial actions.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-rose-50 text-rose-700 text-xs flex items-center gap-2 border border-rose-200">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="font-semibold block mb-1">
              Select Stakeholder <span className="text-rose-500">*</span>
            </label>
            <select
              value={stakeholderId}
              onChange={(e) => setStakeholderId(e.target.value)}
              className="input-field font-medium"
              required
            >
              {stakeholders.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.confirmed.name} — {s.confirmed.designation} ({s.role})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-semibold block mb-1">Interaction Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as InteractionType)}
                className="input-field"
              >
                {INTERACTION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-semibold block mb-1">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="input-field"
                required
              />
            </div>
          </div>

          <div>
            <label className="font-semibold block mb-1">
              Interaction Notes & Key Discussion Points <span className="text-rose-500">*</span>
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Reviewed 500-gene assay turnaround time. Addressed validation protocol questions..."
              rows={3}
              className="input-field"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-semibold block mb-1">Evaluation Outcome</label>
              <select
                value={outcome}
                onChange={(e) => setOutcome(e.target.value as InteractionOutcome)}
                className="input-field font-semibold"
              >
                {OUTCOMES.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-semibold block mb-1">Agreed Next Step</label>
              <input
                type="text"
                value={nextStep}
                onChange={(e) => setNextStep(e.target.value)}
                placeholder="e.g. Deliver sample VCF file by Dec 1"
                className="input-field"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Recording...' : 'Save Interaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
