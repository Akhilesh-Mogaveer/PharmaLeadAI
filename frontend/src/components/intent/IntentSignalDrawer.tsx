import React, { useState } from 'react';
import { IntentSignal } from '@/types/intentRadar';
import {
  IntentCategoryBadge,
  SignalVerificationBadge,
  UrgencyBadge,
} from './IntentCategoryBadge';
import {
  X,
  Building2,
  MapPin,
  Calendar,
  FileCheck2,
  Sparkles,
  Link as LinkIcon,
  Kanban,
  CheckCircle2,
  ExternalLink,
  Award,
  AlertTriangle,
  Clock,
  Trash2,
  ShieldCheck,
} from 'lucide-react';
import { formatINR } from '@/utils/formatters';

interface IntentSignalDrawerProps {
  signal: IntentSignal | null;
  onClose: () => void;
  onVerify: (signal: IntentSignal) => void;
  onLinkLead: (signal: IntentSignal) => void;
  onConvertOpp: (signal: IntentSignal) => void;
  onDismiss: (signal: IntentSignal) => void;
}

export const IntentSignalDrawer: React.FC<IntentSignalDrawerProps> = ({
  signal,
  onClose,
  onVerify,
  onLinkLead,
  onConvertOpp,
  onDismiss,
}) => {
  if (!signal) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-sm flex justify-end"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-white dark:bg-slate-900 h-full shadow-elevated border-l border-slate-200 dark:border-slate-800 p-6 overflow-y-auto space-y-5 flex flex-col justify-between"
      >
        <div className="space-y-5">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <IntentCategoryBadge category={signal.category} size="md" />
                <UrgencyBadge urgency={signal.inferred.urgency} />
                <SignalVerificationBadge status={signal.verificationStatus} />
              </div>

              <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-2">
                {signal.headline}
              </h2>

              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5 text-teal-600" />
                  {signal.organizationName}
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-slate-400" />
                  {signal.city}, {signal.state}
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-slate-400" />
                  {signal.observedDate}
                </span>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
              aria-label="Close Drawer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* SECTION 1: VERIFIABLE OBSERVED FACTS (Verifiable Document Evidence) */}
          <div className="p-4 rounded-xl border-2 border-blue-200 dark:border-blue-900 bg-blue-50/30 dark:bg-blue-950/20 space-y-3">
            <div className="flex items-center justify-between border-b border-blue-200 dark:border-blue-800 pb-2">
              <span className="font-bold uppercase tracking-wider text-xs text-blue-900 dark:text-blue-300 flex items-center gap-1.5">
                <FileCheck2 className="w-4 h-4 text-blue-600" />
                1. Verifiable Observed Information (Direct Document Excerpt)
              </span>
              <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-800 dark:text-blue-200 font-semibold">
                {signal.observed.documentType}
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div>
                <span className="text-[11px] text-slate-500 block mb-1">Gazette / Filing Excerpt:</span>
                <p className="p-3 rounded-lg bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 italic leading-relaxed border border-slate-200 dark:border-slate-800">
                  "{signal.observed.factualExcerpt}"
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-[11px]">
                <div className="p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-400 block text-[10px] uppercase font-sans">Source Publication</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200 truncate block">
                    {signal.observed.sourceName}
                  </span>
                </div>
                <div className="p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-400 block text-[10px] uppercase font-sans">Citation Ref</span>
                  <span className="font-semibold text-teal-700 dark:text-teal-400 truncate block">
                    {signal.observed.sourceCitationRef || 'N/A'}
                  </span>
                </div>
              </div>

              {signal.observed.declaredScaleOrCapacity && (
                <div className="p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-400 block text-[10px] uppercase font-sans">Declared Scale / Bed Capacity</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {signal.observed.declaredScaleOrCapacity}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* SECTION 2: INFERRED BUYING INTENT (Commercial Synthesis) */}
          <div className="p-4 rounded-xl border-2 border-indigo-200 dark:border-indigo-900 bg-indigo-50/30 dark:bg-indigo-950/20 space-y-3">
            <div className="flex items-center justify-between border-b border-indigo-200 dark:border-indigo-800 pb-2">
              <span className="font-bold uppercase tracking-wider text-xs text-indigo-900 dark:text-indigo-300 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-indigo-600" />
                2. Inferred Commercial Buying Intent (Predictive Intelligence)
              </span>
              <span className="font-mono text-xs font-bold text-indigo-700 dark:text-indigo-400">
                Score: {signal.inferred.intentScore}/100
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-400 block text-[10px] uppercase">Projected Contract Value</span>
                  <span className="font-mono text-base font-bold text-teal-700 dark:text-teal-400">
                    {formatINR(signal.inferred.estimatedBudgetINR)}
                  </span>
                </div>
                <div className="p-2.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-400 block text-[10px] uppercase">Procurement Urgency</span>
                  <span className="font-semibold text-slate-900 dark:text-white mt-0.5 block">
                    {signal.inferred.urgency}
                  </span>
                </div>
              </div>

              <div className="p-2.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <span className="text-slate-400 block text-[10px] uppercase">Targeted Product & Specialty</span>
                <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                  {signal.inferred.targetProductCategory} ({signal.inferred.targetTherapeuticArea})
                </p>
              </div>

              <div className="p-2.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <span className="text-slate-400 block text-[10px] uppercase">Inference Rationale</span>
                <p className="text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                  {signal.inferred.inferenceRationale}
                </p>
              </div>
            </div>
          </div>

          {/* CRM Connection Status */}
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs flex items-center justify-between">
            <span className="text-slate-500">CRM Link Status:</span>
            {signal.matchedLeadId ? (
              <span className="font-semibold text-teal-700 dark:text-teal-400 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
                Linked to {signal.matchedLeadName} ({signal.matchedLeadId})
              </span>
            ) : (
              <span className="text-amber-700 dark:text-amber-400 font-semibold">
                Unlinked Lead — Not currently mapped to any CRM account
              </span>
            )}
          </div>
        </div>

        {/* Drawer Action Footer */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {signal.verificationStatus !== 'Verified' && (
              <button
                onClick={() => onVerify(signal)}
                className="btn-secondary text-xs py-2 flex items-center gap-1 text-emerald-700 dark:text-emerald-300 border-emerald-300"
              >
                <ShieldCheck className="w-4 h-4" /> Verify Signal
              </button>
            )}

            {!signal.matchedLeadId && (
              <button
                onClick={() => onLinkLead(signal)}
                className="btn-secondary text-xs py-2 flex items-center gap-1 text-teal-700 dark:text-teal-300 border-teal-300"
              >
                <LinkIcon className="w-4 h-4" /> Link to Existing Lead
              </button>
            )}

            {!signal.linkedOpportunityId && (
              <button
                onClick={() => onConvertOpp(signal)}
                className="btn-teal text-xs py-2 flex items-center gap-1"
              >
                <Kanban className="w-4 h-4" /> Convert to Opportunity
              </button>
            )}
          </div>

          <button
            onClick={() => {
              onDismiss(signal);
              onClose();
            }}
            className="btn-secondary text-xs py-2 text-rose-600 hover:bg-rose-50 border-rose-200"
          >
            <Trash2 className="w-3.5 h-3.5" /> Dismiss
          </button>
        </div>
      </div>
    </div>
  );
};
