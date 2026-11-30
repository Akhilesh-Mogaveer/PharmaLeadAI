import React from 'react';
import { tx } from '@/i18n';
import { ReviewHistoryEntry } from '@/types/complianceGuard';
import { X, History, CheckCircle2, AlertOctagon, Send, FileEdit, Clock } from 'lucide-react';

interface ComplianceReviewHistoryModalProps {
  open: boolean;
  history: ReviewHistoryEntry[];
  draftId: string;
  onClose: () => void;
}

export const ComplianceReviewHistoryModal: React.FC<ComplianceReviewHistoryModalProps> = ({
  open,
  history,
  draftId,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150 my-8"
      >
        <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <History className="w-5 h-5 text-indigo-600" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {tx('auto.ejms93')}
              </h3>
            </div>
            <p className="text-xs text-slate-500 font-mono mt-0.5">
              {tx('auto.186u5hz', { v0: draftId })}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {history.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            {tx('auto.ia881b')}
          </div>
        ) : (
          <div className="space-y-4 border-l-2 border-indigo-200 dark:border-indigo-900 ml-3 pl-4 text-xs py-1">
            {history.map((entry) => {
              let icon = <Clock className="w-3.5 h-3.5 text-slate-500" />;
              if (entry.action === 'Approved') {
                icon = <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />;
              } else if (entry.action === 'Analyzed' && entry.criticalCount > 0) {
                icon = <AlertOctagon className="w-3.5 h-3.5 text-rose-600" />;
              } else if (entry.action === 'Submitted for Approval') {
                icon = <Send className="w-3.5 h-3.5 text-teal-600" />;
              } else if (entry.action === 'Fix Applied') {
                icon = <FileEdit className="w-3.5 h-3.5 text-indigo-600" />;
              }

              return (
                <div key={entry.id} className="relative space-y-1">
                  <div className="absolute -left-[23px] top-0.5 w-4 h-4 bg-white dark:bg-slate-900 rounded-full flex items-center justify-center">
                    {icon}
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {entry.action} <span className="font-mono text-[10px] text-slate-400">(v{entry.version})</span>
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {entry.timestamp}
                    </span>
                  </div>

                  <p className="text-slate-600 dark:text-slate-300">{entry.summary}</p>

                  <div className="flex items-center gap-2 text-[10px] text-slate-400 pt-0.5">
                    <span>By {entry.actor} ({entry.actorRole})</span>
                    {entry.findingsCount > 0 && (
                      <span>{tx('auto.fqxz9l', { v0: entry.findingsCount })}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-end">
          <button onClick={onClose} className="btn-secondary text-xs">
            {tx('auto.1l0xxoj')}
          </button>
        </div>
      </div>
    </div>
  );
};
