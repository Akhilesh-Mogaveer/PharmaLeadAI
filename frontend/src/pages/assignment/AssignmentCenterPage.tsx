import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { tx } from '@/i18n';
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
  ChevronDown,
  ChevronUp,
  Loader2,
  Cpu,
  Scale,
} from 'lucide-react';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import {
  evaluateRepCandidatesForLead,
  fetchAssignmentConflictsApi,
  fetchAssignmentRecommendationsFromBackend,
  optimizeBatchAssignmentsApi,
} from '@/services/assignmentService';
import { PriorityBadge, ScorePill } from '@/components/status/Badges';
import { EmptyState } from '@/components/ui/primitives';
import { extractApiErrorMessage } from '@/services/apiClient';
import { RepCandidateEvaluation } from '@/types';
import { AssignmentConflictAuditResult, AssignmentOptimizeResult } from '@/types/api';
import { formatINR } from '@/utils/formatters';

export const AssignmentCenterPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const ts = (group: string, v: string) => t(`status.${group}.${v}`, { defaultValue: v });
  const [overrideError, setOverrideError] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    currentRole,
    leads,
    representatives,
    assignmentWeights,
    assignmentLogs,
    assignments,
    assignLeadToRep,
    approvePendingAssignment,
    rejectPendingAssignment,
    escalateAssignmentToQueue,
    refreshWorkspaceData,
    pushToast,
    loadingLive,
  } = usePharmaLead();

  const unassignedLeads = leads.filter((l) => !l.assignedRepId && l.status !== 'Duplicate Review');
  const initialId = searchParams.get('leadId') || unassignedLeads[0]?.id || leads[0]?.id || '';
  const [selectedLeadId, setSelectedLeadId] = useState(initialId);
  const [showAssignedDemo, setShowAssignedDemo] = useState(Boolean(searchParams.get('leadId')));
  const [weightsOpen, setWeightsOpen] = useState(false);

  const [overrideModalOpen, setOverrideModalOpen] = useState(false);
  const [overrideRepId, setOverrideRepId] = useState(representatives[0]?.id || '');
  const [overrideReason, setOverrideReason] = useState('');

  // Live Backend Canonical Recommendation, Optimization & Conflict State
  const [liveCandidates, setLiveCandidates] = useState<RepCandidateEvaluation[] | null>(null);
  const [recLoading, setRecLoading] = useState(false);
  const [infeasibleInfo, setInfeasibleInfo] = useState<{ infeasible: boolean; reason?: string | null; incomplete?: string[] }>({ infeasible: false });
  const [strategyLabel, setStrategyLabel] = useState<string>('assignment_analytics.assignment.assignment_engine');
  const [batchOptimizing, setBatchOptimizing] = useState(false);
  const [batchResult, setBatchResult] = useState<AssignmentOptimizeResult | null>(null);
  const [conflictAudit, setConflictAudit] = useState<AssignmentConflictAuditResult | null>(null);

  useEffect(() => {
    if (!selectedLeadId && leads.length > 0) {
      setSelectedLeadId(unassignedLeads[0]?.id || leads[0].id);
    }
  }, [selectedLeadId, leads.length]);

  useEffect(() => {
    if (!overrideRepId && representatives.length > 0) {
      setOverrideRepId(representatives[0].id);
    }
  }, [overrideRepId, representatives.length]);

  const queueList = useMemo(() => {
    const active = leads.filter((l) => l.status !== 'Duplicate Review');
    const sorted = [...active].sort((a, b) => Number(Boolean(a.assignedRepId)) - Number(Boolean(b.assignedRepId)));
    return showAssignedDemo ? sorted.slice(0, 8) : (unassignedLeads.length > 0 ? unassignedLeads.slice(0, 8) : sorted.slice(0, 8));
  }, [leads, unassignedLeads, showAssignedDemo]);

  const selectedLead = leads.find((l) => l.id === selectedLeadId || l.leadCode === selectedLeadId) || queueList[0] || leads[0];

  useEffect(() => {
    if (!selectedLead) return;
    let active = true;
    setRecLoading(true);
    fetchAssignmentRecommendationsFromBackend(selectedLead.id)
      .then((res) => {
        if (!active || !res) return;
        const mapped: RepCandidateEvaluation[] = (res.ranked_candidates || []).map((c) => ({
          repId: c.representative_id,
          repName: c.full_name,
          city: c.city,
          territory: c.territory,
          specialty: (c.specialty || 'Oncology') as any,
          eligible: c.eligible,
          totalMatchScore: c.total_match_score ?? c.match_score,
          conversionRatePct: Number(c.conversion_rate_pct ?? 0),
          whyThisRepresentative: {
            territoryMatch: c.why_this_representative?.territory_match || c.territory,
            therapeuticExpertise: c.why_this_representative?.therapeutic_expertise || '',
            segmentExpertise: c.why_this_representative?.segment_expertise || '',
            productExpertise: c.why_this_representative?.product_expertise || '',
            availableCapacity: c.why_this_representative?.available_capacity || `${c.spare_capacity} open`,
            relationshipHistory: c.why_this_representative?.relationship_history || '',
          },
          breakdown: {
            therapeuticSpecialization: Number(c.score_breakdown?.product_specialization ?? 0),
            customerSegmentExpertise: Number(c.score_breakdown?.customer_expertise ?? 0),
            spareCapacity: Number(c.score_breakdown?.capacity ?? 0),
            previousRelationship: Number(c.score_breakdown?.previous_relationship ?? 0),
            recentPerformance: Number(c.score_breakdown?.performance ?? 0),
          },
          matchReasons: c.match_reasons || [],
          constraintFailures: c.constraint_failures || [],
          currentLoad: c.active_lead_count,
          maxCapacity: c.max_capacity,
        }));
        setLiveCandidates(mapped);
        setInfeasibleInfo({
          infeasible: Boolean(res.infeasible),
          reason: res.infeasibility_reason,
          incomplete: res.incomplete_reasons,
        });
        if (res.optimization_strategy) setStrategyLabel(res.optimization_strategy);
      })
      .catch(() => {
        if (!active) return;
        setLiveCandidates(null);
      })
      .finally(() => {
        if (active) setRecLoading(false);
      });

    fetchAssignmentConflictsApi()
      .then((aud) => {
        if (active) setConflictAudit(aud);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [selectedLead?.id, assignments.length]);

  const rankedCandidates = useMemo(() => {
    if (!selectedLead) return [];
    if (liveCandidates) return liveCandidates.slice(0, 5);
    return evaluateRepCandidatesForLead(selectedLead, representatives, assignmentWeights).slice(0, 5);
  }, [liveCandidates, selectedLead, representatives, assignmentWeights]);

  const topRecommended = rankedCandidates.find((c) => c.eligible) || rankedCandidates[0];
  const pendingApprovals = assignments.filter((a) => a.assignment_status === 'Pending Approval');
  const canApprove = currentRole !== 'Sales Representative';

  const handleBatchOptimize = async () => {
    setBatchOptimizing(true);
    try {
      const targetIds = unassignedLeads.map((l) => l.id);
      const res = await optimizeBatchAssignmentsApi({
        lead_ids: targetIds.length > 0 ? targetIds : undefined,
        persist_recommendations: true,
        auto_approve: false,
      });
      setBatchResult(res);
      pushToast(
        `Batch Optimization: ${res.optimization_status}`,
        `${res.assigned_count} recommendation(s) queued (${res.solver_used}).`
      );
      await refreshWorkspaceData();
    } catch (err) {
      pushToast('Batch Optimization Failed', extractApiErrorMessage(err), 'error');
    } finally {
      setBatchOptimizing(false);
    }
  };

  if (!selectedLead) {
    return (
      <div className="py-12">
        <EmptyState
          title={loadingLive ? 'Loading Assignment Center...' : 'No Leads Available for Assignment'}
          description="Create or capture leads first to generate canonical representative recommendations."
          action={
            !loadingLive ? (
              <button type="button" onClick={() => navigate('/capture')} className="btn-teal text-xs">
                Capture Lead
              </button>
            ) : undefined
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <p className="eyebrow mb-1.5">{t('nav.groups.operations')}</p>
          <h1 className="page-title">{t('pages.assignment.title')}</h1>
          <p className="page-subtitle">{t('pages.assignment.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canApprove && (
            <button
              type="button"
              disabled={batchOptimizing}
              onClick={handleBatchOptimize}
              className="btn-teal text-xs py-1.5"
            >
              {batchOptimizing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Cpu className="w-3.5 h-3.5" />}
              Run Batch Optimizer
            </button>
          )}
          <button
            onClick={() => {
              setShowAssignedDemo((v) => !v);
              if (!showAssignedDemo && leads[0]) setSelectedLeadId(leads[0].id);
            }}
            className="btn-secondary text-xs py-1.5"
          >
            {showAssignedDemo ? t('assign.showQueue') : t('assign.inspectDemo')}
          </button>
          <button
            onClick={() => setWeightsOpen((o) => !o)}
            aria-expanded={weightsOpen}
            className="btn-secondary text-xs py-1.5"
          >
            <Sliders className="w-3.5 h-3.5" />
            {t('assign.weights')}
            {weightsOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>
      </div>

      {/* Collapsible Ranking Weights Accordion */}
      {weightsOpen && (
        <div className="enterprise-card p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2.5 font-mono text-[11px]">
            <span className="font-sans font-semibold text-slate-700 dark:text-slate-300">
              {t('assign.activeWeights')}
            </span>
            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              {t('assign.wTherapeutic', { v: assignmentWeights.therapeuticSpecialization })}
            </span>
            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              {t('assign.wSegment', { v: assignmentWeights.customerSegmentExpertise })}
            </span>
            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              {t('assign.wCapacity', { v: assignmentWeights.spareCapacity })}
            </span>
            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              {t('assign.wRelationship', { v: assignmentWeights.previousRelationship })}
            </span>
            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              {t('assign.wPerformance', { v: assignmentWeights.recentPerformance })}
            </span>
          </div>
          <button
            onClick={() => navigate('/administration')}
            className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
          >
            {t('assign.editWeights')}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Lead Queue */}
        <div className="lg:col-span-4 space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {t('assign.queue', { count: queueList.length })}
          </p>

          <div className="space-y-2">
            {queueList.map((lead) => {
              const active = lead.id === selectedLead.id;
              return (
                <button
                  key={lead.id}
                  onClick={() => setSelectedLeadId(lead.id)}
                  className={`w-full text-left enterprise-card p-3.5 transition-all ${
                    active
                      ? 'border-teal-600 ring-1 ring-teal-600'
                      : 'hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-slate-400">{lead.id}</span>
                    <div className="flex items-center gap-1.5">
                      <ScorePill score={lead.qualificationScore} />
                      <PriorityBadge priority={lead.priority} />
                    </div>
                  </div>
                  <p className="text-[13px] font-semibold text-slate-900 dark:text-white mt-1.5 truncate">
                    {lead.organizationName}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    {lead.city} · {ts('area', lead.therapeuticArea)} · {formatINR(lead.estimatedPotentialINR)}
                  </p>
                  <p className="text-[11px] text-teal-700 dark:text-teal-400 mt-1 font-medium">
                    {lead.assignedRepName ? t('assign.assignedTo', { name: lead.assignedRepName }) : t('assign.awaiting')}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Recommendation & Eligibility Panel */}
        <div className="lg:col-span-8 space-y-5">
          <div className="enterprise-card p-5 space-y-5">
            {/* Selected Lead Header */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <span className="font-mono text-[11px] text-teal-700 dark:text-teal-400 font-medium">
                  {selectedLead.id}
                </span>
                <h2 className="section-title mt-0.5">{selectedLead.organizationName}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {ts('entity', selectedLead.entityType)} · {selectedLead.city} ({selectedLead.territory}) ·{' '}
                  <strong className="text-slate-700 dark:text-slate-300">{ts('area', selectedLead.therapeuticArea)}</strong>
                </p>
              </div>
              <button
                onClick={() => navigate(`/leads/${selectedLead.id}`)}
                className="btn-secondary text-xs shrink-0 py-1.5"
              >
                {t('assign.openLead')} <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Infeasibility / Strategy Status Banner */}
            {recLoading && (
              <p className="text-xs text-ink-secondary flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Evaluating canonical constraints via {strategyLabel}...
              </p>
            )}
            {infeasibleInfo.infeasible && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs space-y-1">
                <p className="font-semibold text-amber-900 dark:text-amber-200">
                  Optimization Infeasible — No Eligible Representative
                </p>
                <p className="text-amber-800 dark:text-amber-300">{infeasibleInfo.reason}</p>
              </div>
            )}

            {/* Top Recommendation Banner */}
            {topRecommended && (
              <div className="p-4 rounded-xl bg-teal-50/60 dark:bg-teal-950/30 border border-teal-200/80 dark:border-teal-800 flex flex-col md:flex-row md:items-center justify-between gap-3.5">
                <div className="text-xs min-w-0 flex items-start gap-3.5">
                  {topRecommended.eligible && <ScoreRing value={topRecommended.totalMatchScore} label={t('assign.weights')} />}
                  <div className="min-w-0">
                  <p className="font-semibold text-teal-950 dark:text-teal-100 flex items-center gap-1.5 text-[13px]">
                    <UserCheck className="w-4 h-4 text-teal-600 shrink-0" />
                    {t('assign.recommended', { name: topRecommended.repName, score: topRecommended.totalMatchScore })}
                  </p>
                  <p className="text-teal-800 dark:text-teal-300 mt-1 leading-relaxed" lang={topRecommended.eligible ? 'en' : undefined}>
                    {topRecommended.eligible ? topRecommended.matchReasons.join(' · ') : t('assign.noEligible')}
                  </p>
                  {topRecommended.eligible && i18n.resolvedLanguage !== 'en' && (
                    <p className="text-meta text-teal-700/80 dark:text-teal-300/80 mt-1">{t('assign.engineNote')}</p>
                  )}
                  </div>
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
                    className="btn-teal text-xs py-1.5"
                  >
                    {t('assign.approve')}
                  </button>
                  <button
                    onClick={() => {
                      setOverrideRepId(rankedCandidates[1]?.repId || topRecommended.repId);
                      setOverrideError(false);
                      setOverrideModalOpen(true);
                    }}
                    className="btn-secondary text-xs py-1.5"
                  >
                    {t('assign.override')}
                  </button>
                  <button
                    onClick={() =>
                      escalateAssignmentToQueue(
                        selectedLead.id,
                        `Escalated ${selectedLead.organizationName} (${selectedLead.city}) for capacity exception review.`
                      )
                    }
                    className="btn-secondary text-xs py-1.5"
                  >
                    <Send className="w-3 h-3" /> {t('assign.escalate')}
                  </button>
                  <button
                    onClick={() =>
                      pushToast(t('assign.rejectedTitle'), `${selectedLead.id} · ${t('assign.rejectedDesc')}`, 'warning')
                    }
                    className="btn-ghost text-xs py-1.5 text-rose-600 hover:text-rose-700"
                    title={t('assign.reject')}
                    aria-label={t('assign.reject')}
                  >
                    <Ban className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Ranked Representatives */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {t('assign.ranked')}
              </h3>

              {rankedCandidates.map((cand, index) => (
                <div
                  key={cand.repId}
                  className={`p-3.5 rounded-xl border text-xs transition-colors ${
                    cand.eligible
                      ? index === 0
                        ? 'border-teal-500/70 bg-white dark:bg-slate-900'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                      : 'border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 opacity-80'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-full font-mono text-[11px] font-semibold flex items-center justify-center shrink-0 ${
                          cand.eligible && index === 0
                            ? 'bg-teal-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        #{index + 1}
                      </span>
                      <div className="min-w-0">
                        <span className="font-semibold text-[13px] text-slate-900 dark:text-white">
                          {cand.repName}
                        </span>
                        <span className="ml-2 text-slate-500">
                          {ts('area', cand.specialty)} · {cand.city} · {t('assign.load', { current: cand.currentLoad, max: cand.maxCapacity })}
                        </span>
                      </div>
                    </div>

                    {cand.eligible ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 font-medium text-[11px] shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        {t('assign.eligible', { score: cand.totalMatchScore })}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 font-medium text-[11px] shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                        {t('assign.ineligible')}
                      </span>
                    )}
                  </div>

                  <div className="mt-2 flex flex-wrap gap-1.5" lang="en">
                    {cand.matchReasons.map((r, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px]"
                      >
                        <CheckCircle2 className="w-3 h-3 text-teal-600" /> {r}
                      </span>
                    ))}
                    {cand.constraintFailures.map((f, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[11px]"
                      >
                        <AlertTriangle className="w-3 h-3" /> {f}
                      </span>
                    ))}
                  </div>

                  {cand.whyThisRepresentative && (
                    <details className="mt-2.5 group" open={index === 0 && cand.eligible}>
                      <summary className="cursor-pointer text-[11px] font-semibold text-slate-600 dark:text-slate-300 select-none">
                        {cand.eligible ? t('assign.why') : t('assign.whyNot')}
                      </summary>
                      <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-[11px]">
                        {[
                          [t('assign.fTerritory'), cand.whyThisRepresentative.territoryMatch],
                          [t('assign.fTherapeutic'), cand.whyThisRepresentative.therapeuticExpertise],
                          [t('assign.fSegment'), cand.whyThisRepresentative.segmentExpertise],
                          [t('assign.fProduct'), cand.whyThisRepresentative.productExpertise],
                          [t('assign.fCapacity'), cand.whyThisRepresentative.availableCapacity],
                          [t('assign.fRelationship'), cand.whyThisRepresentative.relationshipHistory],
                        ].map(([label, value]) => (
                          <div key={label} className="flex justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-1">
                            <span className="text-slate-500">{label}</span>
                            <span lang="en" className="text-slate-800 dark:text-slate-200 text-right">{value}</span>
                          </div>
                        ))}
                      </div>
                      <ScoreBreakdownBar breakdown={cand.breakdown as unknown as Record<string, number>} total={cand.totalMatchScore} />
                    </details>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Batch Optimization Result & Pending Manager Approvals Queue */}
          {(batchResult || pendingApprovals.length > 0 || conflictAudit) && (
            <div className="enterprise-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="card-title flex items-center gap-2">
                  <Scale className="w-4 h-4 text-teal-600" />
                  Governance Queue, Batch Solver & Conflict Audit
                </h3>
                {conflictAudit && (
                  <span className="text-xs font-mono text-ink-secondary">
                    Jain Fairness: {conflictAudit.fairness_metrics?.jain_fairness_index?.toFixed(2) ?? '—'} · Conflicts: {conflictAudit.total_conflicts}
                  </span>
                )}
              </div>

              {batchResult && (
                <div className="p-3.5 rounded-lg bg-surface-subtle border border-line text-xs space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-ink">
                      Batch Solver: {batchResult.optimization_status} ({batchResult.assigned_count} recommended, {batchResult.unassigned_count} unassigned)
                    </span>
                    <span className="badge-teal font-mono">{batchResult.solver_used}</span>
                  </div>
                  {batchResult.is_fallback && batchResult.fallback_reason && (
                    <p className="text-amber-700 dark:text-amber-300">{batchResult.fallback_reason}</p>
                  )}
                  {batchResult.unassigned.length > 0 && (
                    <p className="text-ink-secondary">
                      Unassigned reasons: {batchResult.unassigned.map((u) => `${u.lead_code || u.lead_id}: ${u.reason}`).join(' | ')}
                    </p>
                  )}
                </div>
              )}

              {pendingApprovals.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                    Pending Manager Approvals ({pendingApprovals.length})
                  </p>
                  <div className="divide-y divide-line border border-line rounded-lg overflow-hidden">
                    {pendingApprovals.map((pa) => {
                      const ld = leads.find((l) => l.id === pa.lead_id);
                      const rp = representatives.find((r) => r.id === pa.representative_id);
                      return (
                        <div key={pa.id} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs bg-surface">
                          <div>
                            <p className="font-semibold text-ink">
                              {ld?.organizationName || pa.lead_id} → {rp?.name || pa.representative_id}
                            </p>
                            <p className="text-ink-secondary font-mono">
                              Score: {pa.match_score}/100 · Status: {pa.assignment_status}
                            </p>
                          </div>
                          {canApprove && (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void approvePendingAssignment(pa.id, 'Approved via Assignment Center queue')}
                                className="btn-teal text-xs py-1 px-2.5"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => void rejectPendingAssignment(pa.id, 'Rejected via Assignment Center queue')}
                                className="btn-secondary text-xs py-1 px-2.5 text-rose-600"
                              >
                                Reject
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Assignment Audit Log */}
          <div className="enterprise-card p-5 space-y-3">
            <h3 className="card-title">{t('assign.auditLog')}</h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {assignmentLogs.slice(0, 3).map((log) => (
                <div key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div>
                    <span className="font-medium text-slate-900 dark:text-white">
                      {log.organizationName} → {log.finalRepName}
                    </span>
                    <span className="ml-2 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-medium text-slate-600 dark:text-slate-300">
                      {ts('assignmentAction', log.actionType)}
                    </span>
                    <p lang="en" className="text-slate-500 mt-0.5">{log.reason}</p>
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
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setOverrideModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('assign.overrideTitle')}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl max-w-md w-full p-5 shadow-elevated space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-600" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {t('assign.overrideTitle')}
                </h3>
              </div>
              <button onClick={() => setOverrideModalOpen(false)} className="icon-btn" aria-label={t('common.close')}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label htmlFor="override-rep" className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t('assign.targetRep')}
                </label>
                <select
                  id="override-rep"
                  value={overrideRepId}
                  onChange={(e) => setOverrideRepId(e.target.value)}
                  className="input-field text-xs"
                >
                  {representatives.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} — {ts('area', r.primarySpecialty)} ({r.city} · {r.activeLeads}/{r.maxCapacity})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="override-reason" className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t('assign.justification')}
                </label>
                <textarea
                  id="override-reason"
                  rows={3}
                  value={overrideReason}
                  onChange={(e) => {
                    setOverrideReason(e.target.value);
                    if (e.target.value.trim()) setOverrideError(false);
                  }}
                  aria-invalid={overrideError}
                  aria-describedby={overrideError ? 'override-reason-error' : undefined}
                  className="input-field text-xs"
                />
                {overrideError && (
                  <p id="override-reason-error" role="alert" className="mt-1 text-meta text-danger-ink">
                    {t('assign.justificationRequired')}
                  </p>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setOverrideModalOpen(false)} className="btn-secondary text-xs">
                {t('common.cancel')}
              </button>
              <button
                onClick={() => {
                  if (!overrideReason.trim()) {
                    setOverrideError(true);
                    return;
                  }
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
                {t('assign.confirmOverride')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/** Weighted factor colours — same order as the assignment engine's breakdown. */
const FACTORS = [
  { key: 'therapeuticSpecialization', color: 'bg-intel-500' },
  { key: 'customerSegmentExpertise', color: 'bg-brand-cyan' },
  { key: 'spareCapacity', color: 'bg-ai-500' },
  { key: 'previousRelationship', color: 'bg-navy-600' },
  { key: 'recentPerformance', color: 'bg-amber-400' },
] as const;

/** Circular score indicator for the recommended representative (value from the engine, 0–100). */
const ScoreRing: React.FC<{ value: number; label: string }> = ({ value, label }) => {
  const r = 22;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, value));
  return (
    <span className="relative inline-flex w-14 h-14 shrink-0" role="img" aria-label={`${label}: ${v}/100`}>
      <svg viewBox="0 0 56 56" className="w-14 h-14 -rotate-90" aria-hidden>
        <circle cx="28" cy="28" r={r} fill="none" stroke="currentColor" strokeWidth="5" className="text-teal-100 dark:text-teal-950" />
        <circle cx="28" cy="28" r={r} fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" className="text-intel-500 transition-[stroke-dashoffset] duration-700" strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[14px] font-semibold text-ink tabular-nums">{v}</span>
    </span>
  );
};

/** Stacked contribution bar: how each weighted factor adds up to the ranking score. */
const ScoreBreakdownBar: React.FC<{ breakdown: Record<string, number>; total: number }> = ({ breakdown, total }) => (
  <div className="mt-2.5">
    <div className="flex h-2 w-full rounded-full overflow-hidden bg-surface-subtle" role="img" aria-label={`${total}/100`}>
      {FACTORS.map((f) => {
        const v = breakdown[f.key] ?? 0;
        return v > 0 ? (
          <span key={f.key} className={f.color} style={{ width: `${v}%` }} title={`${tx(`status.weight.${f.key}`)} · ${v}`} />
        ) : null;
      })}
    </div>
    <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[10.5px] text-ink-secondary">
      {FACTORS.map((f) => (
        <li key={f.key} className="inline-flex items-center gap-1">
          <span className={`w-2 h-2 rounded-sm ${f.color}`} aria-hidden />
          {tx(`status.weight.${f.key}`)} <span className="tabular-nums text-ink font-medium">{breakdown[f.key] ?? 0}</span>
        </li>
      ))}
      <li className="ml-auto font-semibold text-ink tabular-nums">= {total}</li>
    </ul>
  </div>
);
