import React from 'react';
import { ConsentStatus, LeadStatus, PriorityLevel } from '@/types';
import { cn } from '@/utils/formatters';
import { Flame, Sun, Snowflake, ShieldCheck, Clock, AlertTriangle, Ban, Info } from 'lucide-react';

export const PriorityBadge: React.FC<{ priority: PriorityLevel; size?: 'sm' | 'md' }> = ({
  priority,
  size = 'sm',
}) => {
  const styles: Record<PriorityLevel, string> = {
    Hot: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
    Warm: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
    Cold: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  };
  const Icon = priority === 'Hot' ? Flame : priority === 'Warm' ? Sun : Snowflake;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 font-medium border rounded',
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs',
        styles[priority]
      )}
    >
      <Icon className="w-3 h-3 shrink-0" />
      {priority}
    </span>
  );
};

export const LeadStatusBadge: React.FC<{ status: LeadStatus }> = ({ status }) => {
  const styles: Record<LeadStatus, string> = {
    New: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    Enriched: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
    'Duplicate Review': 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
    Qualified: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800',
    Assigned: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800',
    Converted: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
    Disqualified: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
  };

  return (
    <span className={cn('inline-flex items-center px-2 py-0.5 text-xs font-medium border rounded', styles[status])}>
      {status}
    </span>
  );
};

export const ScorePill: React.FC<{ score: number }> = ({ score }) => {
  const tone =
    score >= 80
      ? 'text-teal-700 bg-teal-50 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800'
      : score >= 60
      ? 'text-indigo-700 bg-indigo-50 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800'
      : 'text-slate-600 bg-slate-100 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';

  const barColor = score >= 80 ? 'bg-teal-600' : score >= 60 ? 'bg-indigo-600' : 'bg-slate-400';

  return (
    <div className="inline-flex items-center gap-2">
      <span className={cn('font-mono text-xs font-semibold px-2 py-0.5 rounded border', tone)}>
        {score}
      </span>
      <div className="w-12 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden hidden sm:block">
        <div className={cn('h-full rounded-full', barColor)} style={{ width: `${score}%` }} />
      </div>
    </div>
  );
};

export const ConsentBadge: React.FC<{ status: ConsentStatus }> = ({ status }) => {
  const map: Record<ConsentStatus, { cls: string; Icon: React.ElementType }> = {
    Granted: {
      cls: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800',
      Icon: ShieldCheck,
    },
    'Pending Verification': {
      cls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
      Icon: Clock,
    },
    Restricted: {
      cls: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800',
      Icon: AlertTriangle,
    },
    Withdrawn: {
      cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
      Icon: Ban,
    },
  };
  const { cls, Icon } = map[status];
  return (
    <span className={cn('inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium border rounded', cls)}>
      <Icon className="w-3 h-3" />
      {status}
    </span>
  );
};

export const DemoNoticeBanner: React.FC<{ message?: string }> = ({ message }) => (
  <div className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
    <Info className="w-3.5 h-3.5 text-teal-600 shrink-0" />
    <span>
      {message ||
        'Synthetic Demonstration Environment — Seeded commercial B2B dataset with API-ready frontend service contracts.'}
    </span>
  </div>
);
