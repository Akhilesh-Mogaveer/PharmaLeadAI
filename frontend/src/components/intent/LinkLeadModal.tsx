import React, { useState } from 'react';
import { IntentSignal } from '@/types/intentRadar';
import { Lead } from '@/types/lead';
import { X, Link as LinkIcon, Search, Building2, PlusCircle, Check } from 'lucide-react';

interface LinkLeadModalProps {
  signal: IntentSignal | null;
  leads: Lead[];
  onClose: () => void;
  onLink: (signalId: string, leadId: string, leadName: string) => Promise<void>;
  onCreateNewLeadAndLink: (signal: IntentSignal) => void;
}

export const LinkLeadModal: React.FC<LinkLeadModalProps> = ({
  signal,
  leads,
  onClose,
  onLink,
  onCreateNewLeadAndLink,
}) => {
  const [search, setSearch] = useState('');
  const [selectedLeadId, setSelectedLeadId] = useState<string>(leads[0]?.id || '');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!signal) return null;

  const filteredLeads = leads.filter((l) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      l.organizationName.toLowerCase().includes(q) ||
      l.id.toLowerCase().includes(q) ||
      l.city.toLowerCase().includes(q) ||
      l.therapeuticArea.toLowerCase().includes(q)
    );
  });

  const handleExecuteLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLeadId) return;
    const lead = leads.find((l) => l.id === selectedLeadId);
    setIsSubmitting(true);
    try {
      await onLink(signal.id, selectedLeadId, lead?.organizationName || selectedLeadId);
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
              <LinkIcon className="w-4 h-4 text-teal-600" />
              Link Buying Signal to CRM Lead
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Connect <strong>{signal.organizationName}</strong> signal to a tracked institutional account.
            </p>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Signal Summary Pill */}
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs space-y-1">
          <span className="text-[10px] uppercase font-mono font-bold text-slate-400">Target Signal</span>
          <p className="font-bold text-slate-900 dark:text-white">{signal.headline}</p>
          <p className="text-slate-500">{signal.city}, {signal.state} • Score: {signal.inferred.intentScore}/100</p>
        </div>

        <form onSubmit={handleExecuteLink} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Select Existing Lead from Intelligence Database:
            </label>

            <div className="relative mb-2">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search leads by name, city, therapeutic area..."
                className="input-field pl-8 text-xs py-1.5"
              />
            </div>

            <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg">
              {filteredLeads.slice(0, 10).map((l) => {
                const active = selectedLeadId === l.id;
                return (
                  <div
                    key={l.id}
                    onClick={() => setSelectedLeadId(l.id)}
                    className={`p-2.5 cursor-pointer text-xs flex items-center justify-between transition-colors ${
                      active
                        ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-900 dark:text-teal-200 font-semibold'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div>
                      <p className="font-semibold">{l.organizationName}</p>
                      <p className="text-[11px] text-slate-400">{l.id} • {l.city} ({l.therapeuticArea})</p>
                    </div>
                    {active && <Check className="w-4 h-4 text-teal-600 shrink-0" />}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                onCreateNewLeadAndLink(signal);
                onClose();
              }}
              className="text-xs text-teal-700 dark:text-teal-400 hover:underline flex items-center gap-1 font-medium"
            >
              <PlusCircle className="w-3.5 h-3.5" /> Or Intake as New Lead
            </button>

            <div className="flex gap-2">
              <button type="button" onClick={onClose} className="btn-secondary text-xs py-1.5">
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !selectedLeadId}
                className="btn-teal text-xs py-1.5"
              >
                {isSubmitting ? 'Linking...' : 'Confirm Association'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
