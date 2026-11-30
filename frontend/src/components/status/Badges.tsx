import React from 'react';
import { ConsentStatus, LeadStatus, PriorityLevel } from '@/types';
import { useTranslation } from 'react-i18next';
import { cn } from '@/utils/formatters';

export const PriorityBadge: React.FC<{ priority: PriorityLevel; size?: 'sm' | 'md' }> = ({
  priority,
  size = 'sm',
}) => {
  const { t } = useTranslation();
  const styles: Record<PriorityLevel, { wrap: string; dot: string }> = {
    Hot: {
      wrap: 'bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
      dot: 'bg-rose-500',
    },
    Warm: {
      wrap: 'bg-amber-50 text-amber-800 border-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
      dot: 'bg-amber-500',
    },
    Cold: {
      wrap: 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
      dot: 'bg-slate-400',
    },
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 font-medium border rounded',
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs',
        styles[priority].wrap
      )}
    >
      <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', styles[priority].dot)} />
      {t(`status.priority.${priority}`, { defaultValue: priority })}
    </span>
  );
};

export const LeadStatusBadge: React.FC<{ status: LeadStatus }> = ({ status }) => {
  const { t } = useTranslation();
  const styles: Record<LeadStatus, string> = {
    New: 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    Enriched: 'bg-sky-50/70 text-sky-700 border-sky-200/80 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
    'Duplicate Review': 'bg-amber-50 text-amber-800 border-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
    Qualified: 'bg-teal-50/80 text-[#0D9488] border-teal-200/80 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800',
    Assigned: 'bg-[#635BFF]/10 text-[#635BFF] border-[#635BFF]/20 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800',
    Converted: 'bg-emerald-50/80 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
    Disqualified: 'bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
  };

  return (
    <span className={cn('inline-flex items-center px-2 py-0.5 text-[11px] font-medium border rounded whitespace-nowrap', styles[status])}>
      {t(`status.lead.${status}`, { defaultValue: status })}
    </span>
  );
};

export const ScorePill: React.FC<{ score: number }> = ({ score }) => {
  const barColor = score >= 80 ? 'bg-[#0D9488]' : score >= 60 ? 'bg-[#635BFF]' : 'bg-slate-400';

  return (
    <div className="inline-flex items-center gap-2 tabular-nums">
      <span className="font-mono text-[12px] font-semibold text-slate-900 dark:text-slate-100 w-6 text-right">
        {score}
      </span>
      <div className="w-12 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden hidden sm:block">
        <div className={cn('h-full rounded-full', barColor)} style={{ width: `${score}%` }} />
      </div>
    </div>
  );
};

export const ConsentBadge: React.FC<{ status: ConsentStatus }> = ({ status }) => {
  const { t } = useTranslation();
  const map: Record<ConsentStatus, { cls: string; dot: string }> = {
    Granted: {
      cls: 'bg-emerald-50/80 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
      dot: 'bg-emerald-500',
    },
    'Pending Verification': {
      cls: 'bg-amber-50 text-amber-800 border-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
      dot: 'bg-amber-500',
    },
    Restricted: {
      cls: 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
      dot: 'bg-slate-400',
    },
    Withdrawn: {
      cls: 'bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
      dot: 'bg-rose-500',
    },
  };
  const { cls, dot } = map[status];
  return (
    <span className={cn('inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium border rounded', cls)}>
      <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', dot)} />
      {t(`status.consent.${status}`, { defaultValue: status })}
    </span>
  );
};

export const DemoNoticeBanner: React.FC<{ message?: string; text?: string }> = ({ message, text }) => {
  const { t } = useTranslation();
  return (
  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-slate-100/80 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 text-[12px] text-slate-600 dark:text-slate-300">
    <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488] shrink-0" />
    <span>{text || message || t('common.syntheticData')}</span>
  </div>
  );
};
