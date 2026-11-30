import React from 'react';
import { tx } from '@/i18n';
import {
  Building2,
  Stethoscope,
  Dna,
  FlaskConical,
  Award,
  FileText,
  ShoppingBag,
  UserCheck,
  ShieldCheck,
} from 'lucide-react';
import { EvidenceCategory, VerificationStatus, ConfidenceLevel } from '@/types/evidenceGraph';

interface EvidenceCategoryBadgeProps {
  category: EvidenceCategory;
  size?: 'sm' | 'md';
}

export const categoryMeta: Record<
  EvidenceCategory,
  { label: string; icon: React.FC<{ className?: string }>; color: string; border: string; bg: string }
> = {
  institution: {
    get label() { return tx('auto.1pfciu6'); },
    icon: Building2,
    color: 'text-teal-700 dark:text-teal-300',
    border: 'border-teal-300 dark:border-teal-700',
    bg: 'bg-teal-50 dark:bg-teal-950/70',
  },
  therapeutic: {
    get label() { return tx('auto.12viijj'); },
    icon: Stethoscope,
    color: 'text-indigo-700 dark:text-indigo-300',
    border: 'border-indigo-300 dark:border-indigo-700',
    bg: 'bg-indigo-50 dark:bg-indigo-950/70',
  },
  product: {
    get label() { return tx('auto.vc1y2v'); },
    icon: Dna,
    color: 'text-cyan-700 dark:text-cyan-300',
    border: 'border-cyan-300 dark:border-cyan-700',
    bg: 'bg-cyan-50 dark:bg-cyan-950/70',
  },
  clinical_trial: {
    get label() { return tx('auto.1eg8g3w'); },
    icon: FlaskConical,
    color: 'text-purple-700 dark:text-purple-300',
    border: 'border-purple-300 dark:border-purple-700',
    bg: 'bg-purple-50 dark:bg-purple-950/70',
  },
  regulatory_license: {
    get label() { return tx('auto.k41les'); },
    icon: Award,
    color: 'text-emerald-700 dark:text-emerald-300',
    border: 'border-emerald-300 dark:border-emerald-700',
    bg: 'bg-emerald-50 dark:bg-emerald-950/70',
  },
  tender: {
    get label() { return tx('auto.f51mot'); },
    icon: FileText,
    color: 'text-amber-700 dark:text-amber-300',
    border: 'border-amber-300 dark:border-amber-700',
    bg: 'bg-amber-50 dark:bg-amber-950/70',
  },
  procurement: {
    get label() { return tx('auto.1u51orj'); },
    icon: ShoppingBag,
    color: 'text-blue-700 dark:text-blue-300',
    border: 'border-blue-300 dark:border-blue-700',
    bg: 'bg-blue-50 dark:bg-blue-950/70',
  },
  stakeholder: {
    get label() { return tx('auto.p6khs'); },
    icon: UserCheck,
    color: 'text-rose-700 dark:text-rose-300',
    border: 'border-rose-300 dark:border-rose-700',
    bg: 'bg-rose-50 dark:bg-rose-950/70',
  },
  consent: {
    get label() { return tx('auto.ptfnqj'); },
    icon: ShieldCheck,
    color: 'text-emerald-700 dark:text-emerald-300',
    border: 'border-emerald-300 dark:border-emerald-700',
    bg: 'bg-emerald-50 dark:bg-emerald-950/70',
  },
};

export const EvidenceCategoryBadge: React.FC<EvidenceCategoryBadgeProps> = ({ category, size = 'sm' }) => {
  const meta = categoryMeta[category] || categoryMeta.institution;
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

export const VerificationBadge: React.FC<{ status: VerificationStatus }> = ({ status }) => {
  const styles: Record<VerificationStatus, { text: string; bg: string; border: string }> = {
    Verified: {
      text: 'text-emerald-800 dark:text-emerald-300',
      bg: 'bg-emerald-50 dark:bg-emerald-950/70',
      border: 'border-emerald-200 dark:border-emerald-800',
    },
    Corroborated: {
      text: 'text-blue-800 dark:text-blue-300',
      bg: 'bg-blue-50 dark:bg-blue-950/70',
      border: 'border-blue-200 dark:border-blue-800',
    },
    'Self-Reported': {
      text: 'text-amber-800 dark:text-amber-300',
      bg: 'bg-amber-50 dark:bg-amber-950/70',
      border: 'border-amber-200 dark:border-amber-800',
    },
    Inferred: {
      text: 'text-purple-800 dark:text-purple-300',
      bg: 'bg-purple-50 dark:bg-purple-950/70',
      border: 'border-purple-200 dark:border-purple-800',
    },
  };

  const s = styles[status] || styles.Verified;

  return (
    <span className={`inline-flex items-center font-mono font-semibold px-2 py-0.5 rounded text-[10px] border ${s.bg} ${s.border} ${s.text}`}>
      ● {tx(`status.verification.${status}`, { defaultValue: status })}
    </span>
  );
};

export const ConfidenceBadge: React.FC<{ level: ConfidenceLevel }> = ({ level }) => {
  const color =
    level === 'High'
      ? 'text-teal-700 bg-teal-50 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800'
      : level === 'Medium'
      ? 'text-amber-700 bg-amber-50 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
      : 'text-slate-600 bg-slate-50 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';

  return (
    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold font-mono border ${color}`}>
      {tx('auto.vhmtwp', { v0: level })}
    </span>
  );
};
