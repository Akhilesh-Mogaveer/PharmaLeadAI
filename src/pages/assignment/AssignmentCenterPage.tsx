import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  UserCheck,
  CheckCircle2,
  AlertTriangle,
  Sliders,
  ShieldAlert,
  ArrowUpRight,
  Ban,
  Send,
  X,
} from 'lucide-react';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import { evaluateRepCandidatesForLead } from '@/services/assignmentService';
import { PriorityBadge, ScorePill } from '@/components/status/Badges';
import { formatINR } from '@/utils/formatters';

export const AssignmentCenterPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    leads,
    representatives,
    assignmentWeights,
    assignmentLogs,
    assignLeadToRep,
    escalateAssignmentToQueue,
    pushToast,
  } = usePharmaLead();

  const unassignedLeads = leads.filter((l) => !l.assignedRepId && l.status !== 'Duplicate Review');
  const initialId = searchParams.get('leadId') || unassignedLeads[0]?.id || 'LEAD-1001';
  const [selectedLeadId, setSelectedLeadId] = useState(initialId);
  const [showAssignedDemo, setShowAssignedDemo] = useState(Boolean(searchParams.get('leadId')));

  const [overrideModalOpen, setOverrideModalOpen] = useState(false);
  const [overrideRepId, setOverrideRepId] = useState('REP-01');
  const [overrideReason, setOverrideReason] = useState(
    'Strategic key-account continuity requested by Regional Sales Manager.'
  );

  const queueList = showAssignedDemo
    ? leads.filter((l) => l.status !== 'Duplicate Review').slice(0, 8)
    : unassignedLeads.length > 0
    ? unassignedLeads
    : leads.slice(0, 5);

  const selectedLead = leads.find((l) => l.id === selectedLeadId) || queueList[0] || leads[0];

  const rankedCandidates = useMemo(
    () => evaluateRepCandidatesForLead(selectedLead, representatives, assignmentWeights),
    [selectedLead, representatives, assignmentWeights]
  );

  const topRecommended = rankedCandidates[0];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Intelligent Assignment Center
          </h1>
          <p className="text-sm text-slate-500">
            Explainable territory, therapeutic specialization, capacity, and account-relationship matching (Simulated frontend engine).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setShowAssignedDemo((v) => !v);
              if (!showAssignedDemo) setSelectedLeadId('LEAD-1001');
            }}
            className="btn-secondary text-xs"
          >
            {showAssignedDemo ? 'Show Pending Unassigned Only' : 'Inspect LEAD-1001 (ABC Hospital) Ranking'}
          </button>
          <button onClick={() => navigate('/administration')} className="btn-secondary text-xs">
            <Sliders className="w-3.5 h-3.5" /> Configure Weights
          </button>
        </div>
      </div>

      {/* Illustrative Weight Transparency Bar */}
      <div className="enterprise-card p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs bg-slate-50/80 dark:bg-slate-800/40">
        <span className="font-semibold text-slate-700 dark:text-slate-200">
          Active Illustrative Ranking Weights:
        </span>
        <div className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
          <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border">
            Therapeutic Fit: {assignmentWeights.therapeuticSpecialization}%
          </span>
          <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border">
            Segment Expertise: {assignmentWeights.customerSegmentExpertise}%
          </span>
          <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border">
            Spare Capacity: {assignmentWeights.spareCapacity}%
          </span>
          <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border">
            Prior Relationship: {assignmentWeights.previousRelationship}%
          </span>
          <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border">
            Recent Performance: {assignmentWeights.recentPerformance}%
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Lead Queue */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {showAssignedDemo ? 'All Active Leads (Including LEAD-1001)' : `Unassigned Queue (${unassignedLeads.length})`}
            </h2>
          </div>

          <div className="space-y-2.5">
            {queueList.map((lead) => {
              const active = lead.id === selectedLead.id;
              return (
                <button
                  key={lead.id}
                  onClick={() => setSelectedLeadId(lead.id)}
                  className={`w-full text-left enterprise-card p-3.5 transition-all ${
                    active ? 'ring-2 ring-teal-600 border-teal-600' : 'hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] text-slate-500">{lead.id}</span>
                    <div className="flex items-center gap-1.5">
                      <ScorePill score={lead.qualificationScore} />
                      <PriorityBadge priority={lead.priority} />
                    </div>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1.5">
                    {lead.organizationName}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {lead.city} • {lead.therapeuticArea} • {formatINR(lead.estimatedPotentialINR)}
                  </p>
                  <p className="text-[11px] text-teal-700 dark:text-teal-400 mt-1 font-medium">
                    {lead.assignedRepName ? `Currently: ${lead.assignedRepName}` : 'Status: Awaiting Assignment'}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Recommendation & Eligibility Panel */}
        <div className="lg:col-span-8 space-y-4">
          <div className="enterprise-card p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <span className="font-mono text-xs text-teal-700 dark:text-teal-400 font-semibold">
                  Selected Lead • {selectedLead.id}
                </span>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  {selectedLead.organizationName}
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedLead.entityType} • {selectedLead.city} ({selectedLead.territory}) •{' '}
                  <strong>{selectedLead.therapeuticArea}</strong> — {selectedLead.productInterest}
                </p>
              </div>
              <button
                onClick={() => navigate(`/leads/${selectedLead.id}`)}
                className="btn-secondary text-xs shrink-0"
              >
                Lead Dossier <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Primary Actions Bar */}
            {topRecommended && (
              <div className="p-4 rounded-lg bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="text-xs">
                  <p className="font-semibold text-teal-900 dark:text-teal-200 flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-teal-600" />
                    Top Recommendation: {topRecommended.repName} ({topRecommended.totalMatchScore}% Fit)
                  </p>
                  <p className="text-teal-800 dark:text-teal-300 mt-0.5">
                    {topRecommended.eligible
                      ? topRecommended.matchReasons.join(' • ')
                      : 'No fully constraint-free rep in territory — human override or manager queue escalation advised.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    onClick={() =>
                      assignLeadToRep(
                        selectedLead.id,
                        topRecommended.repId,
                        'Approved Recommendation',
                        `Approved #1 ranked candidate (${topRecommended.totalMatchScore}% fit): ${topRecommended.matchReasons.slice(0, 2).join(', ')}.`,
                        topRecommended.repName
                      )
                    }
                    className="btn-teal text-xs"
                  >
                    Approve Assignment
                  </button>
                  <button
                    onClick={() => {
                      setOverrideRepId(rankedCandidates[1]?.repId || topRecommended.repId);
                      setOverrideModalOpen(true);
                    }}
                    className="btn-secondary text-xs"
                  >
                    Change Rep (Override)
                  </button>
                  <button
                    onClick={() =>
                      escalateAssignmentToQueue(
                        selectedLead.id,
                        `Escalated ${selectedLead.organizationName} (${selectedLead.city}) for regional capacity exception review.`
                      )
                    }
                    className="btn-secondary text-xs"
                  >
                    <Send className="w-3 h-3" /> Manager Queue
                  </button>
                  <button
                    onClick={() =>
                      pushToast(
                        'Recommendation Rejected',
                        `Logged rejection for ${selectedLead.id}; please choose an override specialist.`,
                        'warning'
                      )
                    }
                    className="btn-secondary text-xs text-rose-700"
                  >
                    <Ban className="w-3 h-3" /> Reject
                  </button>
                </div>
              </div>
            )}

            {/* Ranked Candidates Breakdown List */}
            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Ranked Representative Evaluation & Hard Constraint Check
              </h3>

              {rankedCandidates.map((cand, index) => (
                <div
                  key={cand.repId}
                  className={`p-4 rounded-lg border text-xs transition-colors ${
                    cand.eligible
                      ? index === 0
                        ? 'border-teal-500 bg-white dark:bg-slate-900'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                      : 'border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 opacity-85'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`w-6 h-6 rounded-full font-mono text-xs font-bold flex items-center justify-center ${
                          cand.eligible && index === 0
                            ? 'bg-teal-600 text-white'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        #{index + 1}
                      </span>
                      <div>
                        <span className="font-bold text-sm text-slate-900 dark:text-white">
                          {cand.repName}
                        </span>
                        <span className="ml-2 text-slate-500">
                          {cand.specialty} • {cand.city} ({cand.currentLoad}/{cand.maxCapacity} active leads)
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {cand.eligible ? (
                        <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200 font-semibold">
                          Eligible • {cand.totalMatchScore}/100
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 font-semibold">
                          Constraint Failed
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Positive Match Reasons & Hard Constraint Failures */}
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {cand.matchReasons.map((r, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                      >
                        <CheckCircle2 className="w-3 h-3 text-teal-600" /> {r}
                      </span>
                    ))}
                    {cand.constraintFailures.map((f, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
                      >
                        <AlertTriangle className="w-3 h-3" /> {f}
                      </span>
                    ))}
                  </div>

                  {/* Score Sub-bars */}
                  <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-5 gap-2 font-mono text-[10px] text-slate-500">
                    <div>Specialty: +{cand.breakdown.therapeuticSpecialization}</div>
                    <div>Segment: +{cand.breakdown.customerSegmentExpertise}</div>
                    <div>Capacity: +{cand.breakdown.spareCapacity}</div>
                    <div>Account Rel: +{cand.breakdown.previousRelationship}</div>
                    <div>Perf: +{cand.breakdown.recentPerformance}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Assignment Decision Audit Log */}
          <div className="enterprise-card p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Assignment Confirmation & Audit Log
            </h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {assignmentLogs.map((log) => (
                <div key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {log.organizationName} ({log.leadId}) → {log.finalRepName}
                    </span>
                    <span className="ml-2 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-medium">
                      {log.actionType}
                    </span>
                    <p className="text-slate-500 mt-0.5">{log.reason}</p>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400 shrink-0">{log.timestamp}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Human Override Modal */}
      {overrideModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-navy-950/60 flex items-center justify-center p-4"
          onClick={() => setOverrideModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Human Assignment Override"
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl max-w-md w-full p-5 shadow-elevated space-y-4"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-600" />
                <h3 className="text-sm font-bold">Human Assignment Override</h3>
              </div>
              <button onClick={() => setOverrideModalOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium mb-1">Select Target Representative</label>
                <select
                  value={overrideRepId}
                  onChange={(e) => setOverrideRepId(e.target.value)}
                  className="input-field text-xs"
                >
                  {representatives.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} — {r.primarySpecialty} ({r.city} • {r.activeLeads}/{r.maxCapacity})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Mandatory Override Justification</label>
                <textarea
                  rows={3}
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  className="input-field text-xs"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setOverrideModalOpen(false)} className="btn-secondary text-xs">
                Cancel
              </button>
              <button
                onClick={() => {
                  assignLeadToRep(
                    selectedLead.id,
                    overrideRepId,
                    'Human Override',
                    overrideReason,
                    topRecommended?.repName || 'None'
                  );
                  setOverrideModalOpen(false);
                }}
                className="btn-teal text-xs"
              >
                Confirm Override Assignment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
