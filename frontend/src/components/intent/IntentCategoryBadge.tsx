import React from 'react';
import { tx } from '@/i18n';
import { SignalCategory, SignalUrgency, SignalVerificationStatus } from '@/types/intentRadar';
import {
  Building2,
  FlaskConical,
  ShoppingBag,
  FileText,
  Hospital,
  Dna,
  Clock,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';

export const signalCategoryMeta: Record<
  SignalCategory,
  { label: string; icon: React.FC<{ className?: string }>; color: string; border: string; bg: string }
> = {
  'Hospital expansion': {
    get label() { return tx('auto.weq0v2'); },
    icon: Hospital,
    color: 'text-teal-700 dark:text-teal-300',
    border: 'border-teal-300 dark:border-teal-700',
    bg: 'bg-teal-50 dark:bg-teal-950/70',
  },
  'Diagnostic laboratory expansion': {
    get label() { return tx('auto.y28gvt'); },
    icon: FlaskConical,
    color: 'text-indigo-700 dark:text-indigo-300',
    border: 'border-indigo-300 dark:border-indigo-700',
    bg: 'bg-indigo-50 dark:bg-indigo-950/70',
  },
  'Procurement announcements': {
    get label() { return tx('auto.9e6jb'); },
    icon: ShoppingBag,
    color: 'text-blue-700 dark:text-blue-300',
    border: 'border-blue-300 dark:border-blue-700',
    bg: 'bg-blue-50 dark:bg-blue-950/70',
  },
  'Public tenders': {
    get label() { return tx('auto.9joyps'); },
    icon: FileText,
    color: 'text-amber-700 dark:text-amber-300',
    border: 'border-amber-300 dark:border-amber-700',
    bg: 'bg-amber-50 dark:bg-amber-950/70',
  },
  'New facility announcements': {
    get label() { return tx('auto.1csxuos'); },
    icon: Building2,
    color: 'text-purple-700 dark:text-purple-300',
    border: 'border-purple-300 dark:border-purple-700',
    bg: 'bg-purple-50 dark:bg-purple-950/70',
  },
  'Product requirements': {
    get label() { return tx('auto.1oin08x'); },
    icon: Dna,
    color: 'text-cyan-700 dark:text-cyan-300',
    border: 'border-cyan-300 dark:border-cyan-700',
    bg: 'bg-cyan-50 dark:bg-cyan-950/70',
  },
};

export const IntentCategoryBadge: React.FC<{ category: SignalCategory; size?: 'sm' | 'md' }> = ({
  category,
  size = 'sm',
}) => {
  const meta = signalCategoryMeta[category] || signalCategoryMeta['Hospital expansion'];
  const Icon = meta.icon;

  return (
    <span
      className={`inline-flex items-center gap-1 font-semibold rounded-md border ${meta.bg} ${meta.border} ${meta.color} ${
        size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'
      }`}
    >
      <Icon className={size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
      {meta.label}
    </span>
  );
};

export const UrgencyBadge: React.FC<{ urgency: SignalUrgency }> = ({ urgency }) => {
  const styles: Record<SignalUrgency, { text: string; bg: string; border: string }> = {
    Immediate: {
      text: 'text-rose-700 dark:text-rose-300 font-bold',
      bg: 'bg-rose-50 dark:bg-rose-950/70',
      border: 'border-rose-300 dark:border-rose-800',
    },
    'Near-term (1-3 months)': {
      text: 'text-amber-700 dark:text-amber-300 font-semibold',
      bg: 'bg-amber-50 dark:bg-amber-950/70',
      border: 'border-amber-300 dark:border-amber-800',
    },
    Exploratory: {
      text: 'text-slate-600 dark:text-slate-300 font-medium',
      bg: 'bg-slate-100 dark:bg-slate-800',
      border: 'border-slate-200 dark:border-slate-700',
    },
  };

  const s = styles[urgency] || styles.Exploratory;

  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono border ${s.bg} ${s.border} ${s.text}`}>
      <Clock className="w-2.5 h-2.5" />
      {urgency}
    </span>
  );
};

export const SignalVerificationBadge: React.FC<{ status: SignalVerificationStatus }> = ({ status }) => {
  if (status === 'Verified') {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
        <ShieldCheck className="w-3 h-3 text-emerald-600" /> {tx('auto.rklrrr')}
      </span>
    );
  }
  if (status === 'Corroborated') {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-800">
        {tx('auto.mutgjs')}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700">
      <AlertCircle className="w-3 h-3 text-slate-400" /> {tx('auto.61jsrm')}
    </span>
  );
};
