import React from 'react';
import { tx } from '@/i18n';
import { IntentSignal } from '@/types/intentRadar';
import {
  IntentCategoryBadge,
  SignalVerificationBadge,
  UrgencyBadge,
} from './IntentCategoryBadge';
import {
  Building2,
  MapPin,
  Calendar,
  ExternalLink,
  Link as LinkIcon,
  Kanban,
  CheckCircle2,
  Eye,
  Trash2,
  Sparkles,
  FileCheck2,
  TrendingUp,
} from 'lucide-react';
import { formatINR } from '@/utils/formatters';

interface IntentSignalCardProps {
  signal: IntentSignal;
  onInspect: (signal: IntentSignal) => void;
  onVerify: (signal: IntentSignal) => void;
  onLinkLead: (signal: IntentSignal) => void;
  onConvertOpp: (signal: IntentSignal) => void;
  onDismiss: (signal: IntentSignal) => void;
}

export const IntentSignalCard: React.FC<IntentSignalCardProps> = ({
  signal,
  onInspect,
  onVerify,
  onLinkLead,
  onConvertOpp,
  onDismiss,
}) => {
  const isHighIntent = signal.inferred.intentScore >= 85;

  return (
    <div
      className={`enterprise-card p-5 space-y-4 transition-all duration-200 hover:shadow-elevated border-l-4 ${
        isHighIntent ? 'border-l-rose-500' : 'border-l-teal-600'
      } ${signal.dismissed ? 'opacity-50' : ''}`}
    >
      {/* Top Meta Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <IntentCategoryBadge category={signal.category} size="md" />
          <UrgencyBadge urgency={signal.inferred.urgency} />
          <SignalVerificationBadge status={signal.verificationStatus} />
        </div>

        <div className="flex items-center gap-2 text-xs">
          {signal.matchedLeadId ? (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/60 px-2.5 py-0.5 rounded border border-teal-200 dark:border-teal-800">
              <LinkIcon className="w-3 h-3" />{' '}{tx('auto.189jobw', { v0: signal.matchedLeadName || signal.matchedLeadId })}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded border border-amber-200 dark:border-amber-800">
              {tx('auto.4lrnx6')}
            </span>
          )}

          {signal.linkedOpportunityId && (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded border border-indigo-200 dark:border-indigo-800">
              <Kanban className="w-3 h-3" /> {signal.linkedOpportunityId}
            </span>
          )}
        </div>
      </div>

      {/* Organization Header & Headline */}
      <div>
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
            {tx('auto.q2iqe1', { v0: signal.observedDate })}
          </span>
        </div>

        <h3 className="text-base font-bold text-slate-900 dark:text-white mt-1.5 leading-snug">
          {signal.headline}
        </h3>
      </div>

      {/* Concise Observed Citation & Intent Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1">
              <FileCheck2 className="w-3 h-3 text-blue-600" />
              {tx('auto.xl7mqa', { v0: signal.observed.documentType })}
            </span>
            {signal.observed.sourceCitationRef && (
              <span className="font-mono text-[10px] text-slate-400">{signal.observed.sourceCitationRef}</span>
            )}
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
            {signal.observed.factualExcerpt}
          </p>
        </div>

        <div className="p-3 rounded-lg bg-indigo-50/40 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/60 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="font-semibold text-[11px] text-indigo-700 dark:text-indigo-300 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-indigo-600" />
              {tx('auto.vc1y2v')}
            </span>
            <p className="font-medium text-slate-800 dark:text-slate-200 truncate mt-0.5">
              {signal.inferred.targetProductCategory}
            </p>
          </div>
          <div className="text-right shrink-0">
            <span className="font-mono text-xs font-bold text-indigo-700 dark:text-indigo-400 block">
              {signal.inferred.intentScore}/100
            </span>
            <span className="font-mono text-[11px] font-semibold text-teal-700 dark:text-teal-400">
              {formatINR(signal.inferred.estimatedBudgetINR)}
            </span>
          </div>
        </div>
      </div>

      {/* Action Toolbar */}
      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => onInspect(signal)}
            className="btn-secondary text-xs py-1.5 flex items-center gap-1 text-slate-700 dark:text-slate-200"
          >
            <Eye className="w-3.5 h-3.5 text-teal-600" />
            {tx('auto.13t4lx6')}
          </button>

          {signal.verificationStatus !== 'Verified' && (
            <button
              onClick={() => onVerify(signal)}
              className="btn-secondary text-xs py-1.5 flex items-center gap-1 text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800 hover:bg-emerald-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {tx('auto.148mws8')}
            </button>
          )}

          {!signal.matchedLeadId && (
            <button
              onClick={() => onLinkLead(signal)}
              className="btn-secondary text-xs py-1.5 flex items-center gap-1 text-teal-700 dark:text-teal-400 border-teal-300 dark:border-teal-800 hover:bg-teal-50"
            >
              <LinkIcon className="w-3.5 h-3.5" />
              {tx('auto.cku77k')}
            </button>
          )}

          {!signal.linkedOpportunityId && (
            <button
              onClick={() => onConvertOpp(signal)}
              className="btn-teal text-xs py-1.5 flex items-center gap-1"
            >
              <Kanban className="w-3.5 h-3.5" />
              {tx('auto.q93340')}
            </button>
          )}
        </div>

        <button
          onClick={() => onDismiss(signal)}
          className="text-xs p-1.5 text-slate-400 hover:text-rose-600 rounded transition-colors"
          title={tx('auto.7dqb9r')}
          aria-label={tx('auto.kzeded')}
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
