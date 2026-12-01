import {
  AssignmentWeightConfig,
  Lead,
  RepCandidateEvaluation,
  Representative,
} from '@/types';

/**
 * Phase 7 — Constraint-Aware Intelligent Representative Assignment Engine
 * Enforces 5 hard eligibility gates first (Territory coverage, Representative availability,
 * Relevant specialization, Quarantine/restriction check, Capacity limit), then ranks
 * eligible representatives using configurable weighted criteria and produces an explicit
 * 'WHY THIS REPRESENTATIVE?' breakdown plus rejection reasons for ineligible candidates.
 */
export function evaluateRepCandidatesForLead(
  lead: Lead,
  representatives: Representative[],
  weights: AssignmentWeightConfig
): RepCandidateEvaluation[] {
  const totalWeight =
    weights.therapeuticSpecialization +
    weights.customerSegmentExpertise +
    weights.spareCapacity +
    weights.previousRelationship +
    weights.recentPerformance || 100;

  return representatives
    .map((rep) => {
      const constraintFailures: string[] = [];
      const matchReasons: string[] = [];

      // Hard eligibility gate 1: Lead restriction check
      if (lead.status === 'Duplicate Review') {
        constraintFailures.push('Lead quarantined pending Duplicate Resolution');
      }

      // Hard eligibility gate 2: Territory coverage
      const territoryMatches =
        rep.territory === lead.territory ||
        rep.city.toLowerCase() === lead.city.toLowerCase();
      if (!territoryMatches) {
        constraintFailures.push(`Outside assigned territory (${rep.territory} vs ${lead.city})`);
      } else {
        matchReasons.push(`Territory match (${lead.city})`);
      }

      // Hard eligibility gate 3: Representative availability
      if (rep.availability === 'On Leave') {
        constraintFailures.push('Representative currently on leave');
      }

      // Hard eligibility gate 4: Capacity limit
      if (rep.activeLeads >= rep.maxCapacity || rep.availability === 'At Capacity') {
        constraintFailures.push(
          `Capacity limit reached (${rep.activeLeads}/${rep.maxCapacity} active leads)`
        );
      }

      // Hard eligibility gate 5: Relevant therapeutic specialization (primary or secondary)
      const hasPrimarySpec = rep.primarySpecialty === lead.therapeuticArea;
      const hasSecondarySpec = rep.secondarySpecialties.includes(lead.therapeuticArea);
      if (!hasPrimarySpec && !hasSecondarySpec) {
        constraintFailures.push(
          `No ${lead.therapeuticArea} certification (${rep.primarySpecialty} specialist)`
        );
      }

      // Weighted dimension 1: Therapeutic & product specialization
      let specRatio = 0.25;
      let therapeuticText = `Unaligned (${rep.primarySpecialty})`;
      if (hasPrimarySpec) {
        specRatio = 1.0;
        therapeuticText = `Primary ${lead.therapeuticArea} specialist`;
        matchReasons.push(`Primary ${lead.therapeuticArea} specialization`);
      } else if (hasSecondarySpec) {
        specRatio = 0.74;
        therapeuticText = `Secondary ${lead.therapeuticArea} coverage`;
        matchReasons.push(`Secondary ${lead.therapeuticArea} expertise`);
      }

      // Weighted dimension 2: Customer segment expertise
      const hasSeg = rep.segmentFocus.includes(lead.entityType);
      const segRatio = hasSeg ? 1.0 : 0.48;
      if (hasSeg) {
        matchReasons.push(`${lead.entityType} segment experience`);
      }

      // Weighted dimension 3: Available capacity / workload balance
      const freeSlots = Math.max(0, rep.maxCapacity - rep.activeLeads);
      const capRatio = Math.min(1, freeSlots / Math.max(1, rep.maxCapacity * 0.5));
      if (freeSlots >= 3) {
        matchReasons.push(`Available capacity (${freeSlots} open slots)`);
      } else if (freeSlots > 0) {
        matchReasons.push(`Limited spare capacity (${freeSlots} slot remaining)`);
      }

      // Weighted dimension 4: Previous account relationship
      const hasRel = rep.existingOrgIds.includes(lead.organizationId);
      const relRatio = hasRel ? 1.0 : 0.22;
      if (hasRel) {
        matchReasons.push('Existing institutional customer relationship');
      }

      // Weighted dimension 5: Historical conversion performance
      const perfRatio = Math.min(1, rep.conversionRatePct / 42);

      const specPoints = Math.round(
        (specRatio * weights.therapeuticSpecialization * 100) / totalWeight
      );
      const segPoints = Math.round(
        (segRatio * weights.customerSegmentExpertise * 100) / totalWeight
      );
      const capPoints = Math.round((capRatio * weights.spareCapacity * 100) / totalWeight);
      const relPoints = Math.round(
        (relRatio * weights.previousRelationship * 100) / totalWeight
      );
      const perfPoints = Math.round((perfRatio * weights.recentPerformance * 100) / totalWeight);

      const rawTotal = Math.min(
        99,
        specPoints + segPoints + capPoints + relPoints + perfPoints
      );
      const eligible = constraintFailures.length === 0;

      return {
        repId: rep.id,
        repName: rep.name,
        city: rep.city,
        territory: rep.territory,
        specialty: rep.primarySpecialty,
        eligible,
        totalMatchScore: eligible ? rawTotal : Math.min(52, Math.round(rawTotal * 0.52)),
        conversionRatePct: rep.conversionRatePct,
        whyThisRepresentative: {
          territoryMatch: territoryMatches
            ? `Verified — covers ${lead.territory}`
            : `Mismatch — assigned to ${rep.territory}`,
          therapeuticExpertise: therapeuticText,
          segmentExpertise: hasSeg
            ? `Direct ${lead.entityType} portfolio experience`
            : `General institutional B2B`,
          productExpertise: hasPrimarySpec
            ? `Certified on ${lead.productInterest}`
            : hasSecondarySpec
            ? `Cross-trained on ${lead.therapeuticArea} assays`
            : `Requires clinical specialist co-travel`,
          availableCapacity: `${freeSlots} open of ${rep.maxCapacity} max (${rep.activeLeads} active)`,
          relationshipHistory: hasRel
            ? `Prior account history with ${lead.organizationName}`
            : `Net-new institutional account outreach`,
        },
        breakdown: {
          therapeuticSpecialization: specPoints,
          customerSegmentExpertise: segPoints,
          spareCapacity: capPoints,
          previousRelationship: relPoints,
          recentPerformance: perfPoints,
        },
        matchReasons,
        constraintFailures,
        currentLoad: rep.activeLeads,
        maxCapacity: rep.maxCapacity,
      };
    })
    .sort((a, b) => {
      if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
      return b.totalMatchScore - a.totalMatchScore;
    });
}

/**
 * Phase 4: Live Canonical Backend Assignment Integration
 * Delegates recommendations, human-in-the-loop approvals, batch OR-Tools/MCMF optimization,
 * and conflict/fairness audits to `/api/v1/assignments/*`.
 */
import type {
  ApiEnvelope,
  AssignmentApiRecord,
  AssignmentConflictAuditResult,
  AssignmentOptimizeResult,
  AssignmentRecommendResult,
} from '@/types/api';
import { apiClient } from './apiClient';

export async function fetchAssignmentRecommendationsFromBackend(
  leadId: string,
  options?: {
    strict_territory?: boolean;
    require_product_match?: boolean;
    weights?: Record<string, number>;
  }
): Promise<AssignmentRecommendResult | null> {
  const res = await apiClient.post<ApiEnvelope<AssignmentRecommendResult>>('/assignments/recommend', {
    lead_id: leadId,
    ...options,
  });
  return res.data.data;
}

export async function createAssignmentApi(payload: {
  lead_id: string;
  representative_id: string;
  allow_override?: boolean;
  override_reason?: string;
  auto_approve?: boolean;
}): Promise<AssignmentApiRecord> {
  const res = await apiClient.post<ApiEnvelope<AssignmentApiRecord>>('/assignments', payload);
  return res.data.data;
}

export async function listAssignmentsApi(params?: {
  lead_id?: string;
  assignment_status?: string;
  page?: number;
  page_size?: number;
}): Promise<{ items: AssignmentApiRecord[]; total: number }> {
  const res = await apiClient.get<ApiEnvelope<AssignmentApiRecord[]>>('/assignments', {
    params: { page: 1, page_size: 100, ...params },
  });
  return {
    items: res.data.data || [],
    total: Number(res.data.meta?.total ?? (res.data.data || []).length),
  };
}

export async function approveAssignmentApi(
  assignmentId: string,
  decisionNotes?: string
): Promise<AssignmentApiRecord> {
  const res = await apiClient.post<ApiEnvelope<AssignmentApiRecord>>(
    `/assignments/${assignmentId}/approve`,
    { decision_notes: decisionNotes }
  );
  return res.data.data;
}

export async function rejectAssignmentApi(
  assignmentId: string,
  decisionNotes?: string
): Promise<AssignmentApiRecord> {
  const res = await apiClient.post<ApiEnvelope<AssignmentApiRecord>>(
    `/assignments/${assignmentId}/reject`,
    { decision_notes: decisionNotes }
  );
  return res.data.data;
}

export async function reassignAssignmentApi(
  assignmentId: string,
  payload: {
    new_representative_id: string;
    allow_override?: boolean;
    override_reason?: string;
  }
): Promise<AssignmentApiRecord> {
  const res = await apiClient.post<ApiEnvelope<AssignmentApiRecord>>(
    `/assignments/${assignmentId}/reassign`,
    payload
  );
  return res.data.data;
}

export async function optimizeBatchAssignmentsApi(payload: {
  lead_ids?: string[];
  prioritize_high_priority?: boolean;
  strict_territory?: boolean;
  require_product_match?: boolean;
  force_fallback?: boolean;
  persist_recommendations?: boolean;
  auto_approve?: boolean;
} = {}): Promise<AssignmentOptimizeResult> {
  const res = await apiClient.post<ApiEnvelope<AssignmentOptimizeResult>>('/assignments/optimize', {
    persist_recommendations: true,
    auto_approve: false,
    ...payload,
  });
  return res.data.data;
}

export async function fetchAssignmentConflictsApi(): Promise<AssignmentConflictAuditResult> {
  const res = await apiClient.get<ApiEnvelope<AssignmentConflictAuditResult>>('/assignments/conflicts');
  return res.data.data;
}

