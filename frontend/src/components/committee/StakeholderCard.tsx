import React from 'react';
import { Stakeholder } from '@/types/buyingCommittee';
import {
  CommitteeRoleBadge,
  VerificationStatusBadge,
  StanceBadge,
  InfluenceLevelBadge,
} from './CommitteeRoleBadge';
import {
  Building2,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  MessageSquare,
  Edit2,
  CheckCircle2,
  ExternalLink,
  ChevronRight,
} from 'lucide-react';

interface StakeholderCardProps {
  stakeholder: Stakeholder;
  isSelected?: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onRecordInteraction: () => void;
  onVerify: () => void;
}

export const StakeholderCard: React.FC<StakeholderCardProps> = ({
  stakeholder,
  isSelected,
  onSelect,
  onEdit,
  onRecordInteraction,
  onVerify,
}) => {
  const isVerified = stakeholder.verificationStatus === 'Verified';

  return (
    <div
      onClick={onSelect}
      className={`rounded-xl border transition-all duration-200 cursor-pointer overflow-hidden bg-white dark:bg-slate-900 shadow-sm hover:shadow-md ${
        isSelected
          ? 'border-indigo-500 ring-2 ring-indigo-500/20 dark:border-indigo-400'
          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
      }`}
    >
      {/* Top Banner / Role & Verification */}
      <div className="p-4 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-800/30 flex items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <CommitteeRoleBadge role={stakeholder.role} size="sm" />
            <VerificationStatusBadge status={stakeholder.verificationStatus} size="sm" />
          </div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-white pt-1">
            {stakeholder.confirmed.name}
          </h4>
          <p className="text-xs text-slate-500 line-clamp-1">
            {stakeholder.confirmed.designation}
          </p>
        </div>

        <div className="flex flex-col items-end gap-1 shrink-0">
          <StanceBadge stance={stakeholder.inferred.predictedStance} size="sm" />
          <InfluenceLevelBadge influence={stakeholder.inferred.influenceLevel} />
        </div>
      </div>

      {/* Main Body: Two Distinct Partitioned Sections */}
      <div className="p-4 space-y-3.5 text-xs">
        {/* SECTION 1: CONFIRMED VERIFIABLE FACTS */}
        <div className="space-y-1.5 p-2.5 rounded-lg bg-emerald-50/30 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/40">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-emerald-800 dark:text-emerald-300 text-[11px] uppercase tracking-wider flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Confirmed Registry Facts
            </span>
            <span className="text-[10px] text-slate-400 font-mono">
              {stakeholder.confirmed.sourceRegistry.split(' ')[0]}
            </span>
          </div>

          <div className="text-slate-600 dark:text-slate-300 space-y-1 text-[11px]">
            <p className="flex items-center gap-1.5">
              <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
              <span>
                {stakeholder.confirmed.department} • {stakeholder.confirmed.organization}
              </span>
            </p>
            {stakeholder.confirmed.officialEmail && (
              <p className="flex items-center gap-1.5">
                <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                <span className="font-mono">{stakeholder.confirmed.officialEmail}</span>
              </p>
            )}
            {stakeholder.confirmed.contactNumber && (
              <p className="flex items-center gap-1.5">
                <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                <span className="font-mono">{stakeholder.confirmed.contactNumber}</span>
              </p>
            )}
            <p className="text-[10px] text-slate-400 italic pt-0.5">
              Citation: {stakeholder.confirmed.sourceRegistry}
            </p>
          </div>
        </div>

        {/* SECTION 2: INFERRED COMMERCIAL INTELLIGENCE */}
        <div className="space-y-1.5 p-2.5 rounded-lg bg-indigo-50/30 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-indigo-800 dark:text-indigo-300 text-[11px] uppercase tracking-wider flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              Inferred Decision Intelligence
            </span>
            <span className="text-[10px] font-mono font-bold text-indigo-600 dark:text-indigo-400">
              Power: {stakeholder.inferred.decisionPowerScore}/100
            </span>
          </div>

          <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
            {stakeholder.inferred.stanceRationale}
          </p>

          {/* Key concerns and priorities tags */}
          <div className="flex flex-wrap gap-1 pt-1">
            {stakeholder.inferred.keyConcerns.slice(0, 2).map((c, i) => (
              <span
                key={i}
                className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
              >
                Concern: {c}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Footer Quick Action Bar */}
      <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onRecordInteraction();
            }}
            className="p-1.5 text-slate-600 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-slate-800 rounded transition-colors flex items-center gap-1"
            title="Log Touchpoint / Meeting"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span className="text-[11px] font-medium hidden sm:inline">Log Touchpoint</span>
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
            className="p-1.5 text-slate-600 hover:text-teal-600 dark:text-slate-400 dark:hover:text-teal-400 hover:bg-teal-50 dark:hover:bg-slate-800 rounded transition-colors flex items-center gap-1"
            title="Edit Role & Profile"
          >
            <Edit2 className="w-3.5 h-3.5" />
            <span className="text-[11px] font-medium hidden sm:inline">Edit</span>
          </button>

          {!isVerified && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onVerify();
              }}
              className="p-1.5 text-amber-700 hover:text-emerald-700 dark:text-amber-400 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-slate-800 rounded transition-colors flex items-center gap-1"
              title="Verify Official Registry Source"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span className="text-[11px] font-medium hidden sm:inline">Verify</span>
            </button>
          )}
        </div>

        <button
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
          }}
          className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-0.5"
        >
          Details <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
