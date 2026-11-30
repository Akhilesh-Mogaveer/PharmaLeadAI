import React from 'react';
import { tx } from '@/i18n';
import {
  ComplianceFindingCategory,
  ComplianceFindingSeverity,
  DraftApprovalStatus,
} from '@/types/complianceGuard';
import {
  AlertOctagon,
  AlertTriangle,
  Info,
  HelpCircle,
  FileWarning,
  Scale,
  Ban,
  FileCheck2,
  FileText,
  Clock,
  CheckCircle2,
  XCircle,
} from 'lucide-react';

export const ComplianceCategoryBadge: React.FC<{
  category: ComplianceFindingCategory;
  size?: 'sm' | 'md';
}> = ({ category, size = 'md' }) => {
  const sizeClass = size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs';

  switch (category) {
    case 'Unsupported product claims':
      return (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full font-semibold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800 ${sizeClass}`}
        >
          <AlertOctagon className="w-3 h-3 text-rose-600 dark:text-rose-400" />
          {tx('auto.1o44jfw')}
        </span>
      );
    case 'Unapproved promotional wording':
      return (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full font-semibold bg-red-50 text-red-700 border border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800 ${sizeClass}`}
        >
          <Ban className="w-3 h-3 text-red-600 dark:text-red-400" />
          {tx('auto.sp3y41')}
        </span>
      );
    case 'Potentially misleading statements':
      return (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800 ${sizeClass}`}
        >
          <Scale className="w-3 h-3 text-amber-600 dark:text-amber-400" />
          {tx('auto.1flbak1')}
        </span>
      );
    case 'Inconsistent product information':
      return (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full font-semibold bg-orange-50 text-orange-700 border border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800 ${sizeClass}`}
        >
          <FileWarning className="w-3 h-3 text-orange-600 dark:text-orange-400" />
          {tx('auto.gjpkwi')}
        </span>
      );
    case 'Missing required disclaimers':
      return (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full font-semibold bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800 ${sizeClass}`}
        >
          <FileText className="w-3 h-3 text-blue-600 dark:text-blue-400" />
          {tx('auto.12dpdsi')}
        </span>
      );
    case 'Missing supporting documents':
      return (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full font-semibold bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800 ${sizeClass}`}
        >
          <FileCheck2 className="w-3 h-3 text-purple-600 dark:text-purple-400" />
          {tx('auto.1n36chg')}
        </span>
      );
  }
};

export const ComplianceSeverityBadge: React.FC<{
  severity: ComplianceFindingSeverity;
}> = ({ severity }) => {
  switch (severity) {
    case 'Critical':
      return (
        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
          {tx('auto.1vexiiq')}
        </span>
      );
    case 'Major':
      return (
        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
          {tx('auto.16gq7bx')}
        </span>
      );
    case 'Minor':
      return (
        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border border-blue-300 dark:border-blue-800">
          {tx('auto.43krm1')}
        </span>
      );
    case 'Advisory':
      return (
        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
          {tx('auto.5zonv2')}
        </span>
      );
  }
};

export const DraftApprovalBadge: React.FC<{ status: DraftApprovalStatus }> = ({ status }) => {
  switch (status) {
    case 'Approved for Transmission':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          {tx('auto.1qbwg8z')}
        </span>
      );
    case 'Blocked - Policy Violations':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
          <AlertOctagon className="w-3.5 h-3.5 text-rose-600" />
          {tx('auto.e49p9h')}
        </span>
      );
    case 'Pending Compliance Review':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
          <Clock className="w-3.5 h-3.5 text-amber-600" />
          {tx('auto.2bvbw')}
        </span>
      );
    case 'Scanning':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 border border-indigo-300 dark:border-indigo-800 animate-pulse">
          <Clock className="w-3.5 h-3.5" />
          {tx('auto.1gmyb7v')}
        </span>
      );
    case 'Rejected':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300 border border-red-300 dark:border-red-800">
          <XCircle className="w-3.5 h-3.5 text-red-600" />
          {tx('auto.82gqgn')}
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
          {tx('auto.129n38s')}
        </span>
      );
  }
};
