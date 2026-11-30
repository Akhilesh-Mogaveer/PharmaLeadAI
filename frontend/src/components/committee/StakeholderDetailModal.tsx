import React from 'react';
import {
  Stakeholder,
  StakeholderInteraction,
  StakeholderRelationship,
} from '@/types/buyingCommittee';
import {
  CommitteeRoleBadge,
  VerificationStatusBadge,
  StanceBadge,
  InfluenceLevelBadge,
} from './CommitteeRoleBadge';
import {
  X,
  Building2,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  Calendar,
  MessageSquare,
  CheckCircle2,
  ExternalLink,
  Edit2,
  AlertTriangle,
} from 'lucide-react';

interface StakeholderDetailModalProps {
  stakeholder: Stakeholder | null;
  interactions: StakeholderInteraction[];
  relationships: StakeholderRelationship[];
  onClose: () => void;
  onEdit: () => void;
  onRecordInteraction: () => void;
  onVerify: () => void;
}

export const StakeholderDetailModal: React.FC<StakeholderDetailModalProps> = ({
  stakeholder,
  interactions,
  relationships,
  onClose,
  onEdit,
  onRecordInteraction,
  onVerify,
}) => {
  if (!stakeholder) return null;

  const relevantInteractions = interactions.filter(
    (i) => i.stakeholderId === stakeholder.id
  );

  const relevantRelationships = relationships.filter(
    (r) =>
      r.fromStakeholderId === stakeholder.id || r.toStakeholderId === stakeholder.id
  );

  const isVerified = stakeholder.verificationStatus === 'Verified';

  return (
    <div
      className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-xs flex justify-end"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-white dark:bg-slate-900 h-full shadow-2xl border-l border-slate-200 dark:border-slate-800 p-6 overflow-y-auto space-y-5 animate-in slide-in-from-right duration-200"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                {stakeholder.id}
              </span>
              <CommitteeRoleBadge role={stakeholder.role} />
              <VerificationStatusBadge status={stakeholder.verificationStatus} />
            </div>

            <h2 className="text-xl font-bold text-slate-900 dark:text-white pt-1">
              {stakeholder.confirmed.name}
            </h2>
            <p className="text-xs text-slate-500">
              {stakeholder.confirmed.designation} • {stakeholder.confirmed.department}
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Buttons Row */}
        <div className="flex items-center gap-2 pt-1">
          <button
            onClick={onRecordInteraction}
            className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5"
          >
            <MessageSquare className="w-3.5 h-3.5" /> Log Touchpoint
          </button>

          <button
            onClick={onEdit}
            className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5"
          >
            <Edit2 className="w-3.5 h-3.5" /> Edit Profile & Role
          </button>

          {!isVerified && (
            <button
              onClick={onVerify}
              className="btn-teal text-xs py-1.5 px-3 flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> Verify Official Fact
            </button>
          )}
        </div>

        {/* CONFIRMED VERIFIABLE FACTS (STRICTLY PARTITIONED) */}
        <div className="p-4 rounded-xl bg-emerald-50/40 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/60 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-emerald-900 dark:text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Confirmed Verifiable Facts (Registry Citations)
            </h3>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 font-semibold">
              Official Record
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-slate-400 block text-[11px]">Organization</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {stakeholder.confirmed.organization}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[11px]">Department</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {stakeholder.confirmed.department}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[11px]">Official Email</span>
              <span className="font-mono text-slate-700 dark:text-slate-300">
                {stakeholder.confirmed.officialEmail || 'Not published / available'}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[11px]">Contact Phone</span>
              <span className="font-mono text-slate-700 dark:text-slate-300">
                {stakeholder.confirmed.contactNumber || 'Not published'}
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-emerald-100 dark:border-emerald-900/50 text-xs">
            <span className="text-slate-400 block text-[11px]">Primary Source Citation</span>
            <p className="font-mono text-slate-700 dark:text-slate-300 text-[11px] mt-0.5">
              {stakeholder.confirmed.sourceRegistry}
            </p>
            {stakeholder.confirmed.verifiedAt && (
              <p className="text-[10px] text-emerald-700 dark:text-emerald-400 mt-1">
                Verified on {stakeholder.confirmed.verifiedAt} by{' '}
                {stakeholder.confirmed.verifiedBy || 'Reviewer'}
              </p>
            )}
          </div>
        </div>

        {/* INFERRED COMMERCIAL INTELLIGENCE (STRICTLY PARTITIONED) */}
        <div className="p-4 rounded-xl bg-indigo-50/40 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-800/60 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-indigo-900 dark:text-indigo-300 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              Inferred Decision Intelligence (AI Copilot Modeling)
            </h3>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-300 font-semibold">
              Heuristic Assessment
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="p-2.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <span className="text-[10px] text-slate-400 block">Predicted Stance</span>
              <div className="mt-1">
                <StanceBadge stance={stakeholder.inferred.predictedStance} size="sm" />
              </div>
            </div>

            <div className="p-2.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <span className="text-[10px] text-slate-400 block">Influence Tier</span>
              <div className="mt-1">
                <InfluenceLevelBadge influence={stakeholder.inferred.influenceLevel} />
              </div>
            </div>

            <div className="p-2.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <span className="text-[10px] text-slate-400 block">Decision Power</span>
              <span className="font-mono font-bold text-sm text-indigo-600 dark:text-indigo-400 mt-0.5 block">
                {stakeholder.inferred.decisionPowerScore}/100
              </span>
            </div>
          </div>

          <div className="text-xs space-y-2">
            <div>
              <span className="text-slate-400 block text-[11px] font-semibold">
                Stance & Rationale
              </span>
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed mt-0.5">
                {stakeholder.inferred.stanceRationale}
              </p>
            </div>

            <div>
              <span className="text-slate-400 block text-[11px] font-semibold">
                Key Technical & Commercial Concerns
              </span>
              <ul className="list-disc list-inside text-slate-600 dark:text-slate-300 space-y-0.5 mt-0.5">
                {stakeholder.inferred.keyConcerns.map((concern, idx) => (
                  <li key={idx}>{concern}</li>
                ))}
              </ul>
            </div>

            <div>
              <span className="text-slate-400 block text-[11px] font-semibold">
                Evaluation Priorities
              </span>
              <ul className="list-disc list-inside text-slate-600 dark:text-slate-300 space-y-0.5 mt-0.5">
                {stakeholder.inferred.buyingPriorities.map((p, idx) => (
                  <li key={idx}>{p}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* RELEVANT RELATIONSHIPS */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
            Committee Influence Ties ({relevantRelationships.length})
          </h3>
          {relevantRelationships.length === 0 ? (
            <p className="text-xs text-slate-400 italic">No direct relationships mapped yet.</p>
          ) : (
            <div className="space-y-2">
              {relevantRelationships.map((rel) => (
                <div
                  key={rel.id}
                  className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-xs flex items-center justify-between"
                >
                  <div>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {rel.type}
                    </span>
                    <span className="text-slate-400 ml-2 font-mono text-[11px]">
                      ({rel.strength} link)
                    </span>
                    {rel.notes && (
                      <p className="text-slate-500 text-[11px] mt-0.5">{rel.notes}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* LOGGED TOUCHPOINTS & INTERACTIONS */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Interaction Log History ({relevantInteractions.length})
            </h3>
            <button
              onClick={onRecordInteraction}
              className="text-xs text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
            >
              + Log New Touchpoint
            </button>
          </div>

          {relevantInteractions.length === 0 ? (
            <div className="p-4 text-center rounded-lg border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400">
              No interactions logged for this stakeholder yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {relevantInteractions.map((int) => (
                <div
                  key={int.id}
                  className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1.5 text-xs shadow-2xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {int.type}
                    </span>
                    <span className="font-mono text-slate-400 text-[11px]">{int.date}</span>
                  </div>

                  <p className="text-slate-600 dark:text-slate-300">{int.notes}</p>

                  <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-100 dark:border-slate-800">
                    <span
                      className={`font-semibold ${
                        int.outcome === 'Positive'
                          ? 'text-emerald-600'
                          : int.outcome === 'Objection Raised'
                          ? 'text-rose-600'
                          : 'text-amber-600'
                      }`}
                    >
                      Outcome: {int.outcome}
                    </span>
                    <span className="text-slate-400">Recorded by {int.recordedBy}</span>
                  </div>

                  {int.nextStep && (
                    <p className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium">
                      Next Step: {int.nextStep}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
