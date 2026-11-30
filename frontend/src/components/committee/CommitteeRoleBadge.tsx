import React from 'react';
import { tx } from '@/i18n';
import {
  StakeholderRole,
  StakeholderVerificationStatus,
  StakeholderStance,
  StakeholderInfluence,
} from '@/types/buyingCommittee';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  Crown,
  ShoppingBag,
  Cpu,
  Coins,
  FlaskConical,
  Flame,
  HelpCircle,
} from 'lucide-react';

interface RoleBadgeProps {
  role: StakeholderRole;
  size?: 'sm' | 'md';
}

export const CommitteeRoleBadge: React.FC<RoleBadgeProps> = ({ role, size = 'md' }) => {
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs';

  switch (role) {
    case 'Decision maker':
      return (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full font-semibold bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800 ${sizeClasses}`}
        >
          <Crown className="w-3 h-3 text-purple-600 dark:text-purple-400" />
          {tx('auto.dlrcmr')}
        </span>
      );
    case 'Internal champion':
      return (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full font-semibold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800 ${sizeClasses}`}
        >
          <Flame className="w-3 h-3 text-rose-600 dark:text-rose-400" />
          {tx('auto.1a76ycn')}
        </span>
      );
    case 'Clinical/lab evaluator':
      return (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full font-semibold bg-teal-50 text-teal-700 border border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800 ${sizeClasses}`}
        >
          <FlaskConical className="w-3 h-3 text-teal-600 dark:text-teal-400" />
          {tx('auto.za0jxf')}
        </span>
      );
    case 'Technical evaluator':
      return (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full font-semibold bg-cyan-50 text-cyan-700 border border-cyan-200 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-800 ${sizeClasses}`}
        >
          <Cpu className="w-3 h-3 text-cyan-600 dark:text-cyan-400" />
          {tx('auto.115b6lt')}
        </span>
      );
    case 'Procurement':
      return (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full font-semibold bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800 ${sizeClasses}`}
        >
          <ShoppingBag className="w-3 h-3 text-blue-600 dark:text-blue-400" />
          {tx('auto.hchox1')}
        </span>
      );
    case 'Finance':
      return (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800 ${sizeClasses}`}
        >
          <Coins className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
          {tx('auto.1iwemj1')}
        </span>
      );
    default:
      return (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full font-semibold bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 ${sizeClasses}`}
        >
          <HelpCircle className="w-3 h-3 text-slate-500" />
          {role}
        </span>
      );
  }
};

export const VerificationStatusBadge: React.FC<{
  status: StakeholderVerificationStatus;
  size?: 'sm' | 'md';
}> = ({ status, size = 'md' }) => {
  const sizeClasses = size === 'sm' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-xs';

  if (status === 'Verified') {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800 ${sizeClasses}`}
      >
        <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
        {tx('auto.10i2dll')}
      </span>
    );
  }

  if (status === 'Pending Verification') {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded font-medium bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800 ${sizeClasses}`}
      >
        <Clock className="w-3 h-3 text-amber-600 dark:text-amber-400" />
        {tx('auto.7ony7z')}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 rounded font-medium bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800 ${sizeClasses}`}
    >
      <AlertTriangle className="w-3 h-3 text-rose-600 dark:text-rose-400" />
      {tx('auto.1m2j2st')}
    </span>
  );
};

export const StanceBadge: React.FC<{ stance: StakeholderStance; size?: 'sm' | 'md' }> = ({
  stance,
  size = 'md',
}) => {
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs';

  switch (stance) {
    case 'Internal Champion':
      return (
        <span
          className={`inline-flex items-center gap-1 rounded-md font-semibold bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 ${sizeClasses}`}
        >
          {tx('auto.12oyk7a')}
        </span>
      );
    case 'Supporter':
      return (
        <span
          className={`inline-flex items-center gap-1 rounded-md font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 ${sizeClasses}`}
        >
          {tx('auto.7txk6e')}
        </span>
      );
    case 'Neutral':
      return (
        <span
          className={`inline-flex items-center gap-1 rounded-md font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 ${sizeClasses}`}
        >
          {tx('auto.1d120he')}
        </span>
      );
    case 'Skeptic':
      return (
        <span
          className={`inline-flex items-center gap-1 rounded-md font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 ${sizeClasses}`}
        >
          {tx('auto.rdblfz')}
        </span>
      );
    case 'Blocker':
      return (
        <span
          className={`inline-flex items-center gap-1 rounded-md font-semibold bg-red-100 text-red-800 dark:bg-red-950/80 dark:text-red-300 ${sizeClasses}`}
        >
          {tx('auto.1li8gyi')}
        </span>
      );
  }
};

export const InfluenceLevelBadge: React.FC<{ influence: StakeholderInfluence }> = ({ influence }) => {
  if (influence === 'High') {
    return (
      <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300">
        {tx('auto.tyb9na')}
      </span>
    );
  }
  if (influence === 'Medium') {
    return (
      <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
        {tx('auto.136jmay')}
      </span>
    );
  }
  return (
    <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
      {tx('auto.5vhbsi')}
    </span>
  );
};
