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
 * Phase 7: Live Backend Integration
 * Fetches server-side constrained assignment recommendations from the backend.
 */
export async function fetchAssignmentRecommendationsFromBackend(
  leadId: string
): Promise<any[] | null> {
  try {
    const { apiClient } = await import('./apiClient');
    const res = await apiClient.post('/assignments/recommend', { lead_id: leadId });
    if (res.data?.data) {
      return Array.isArray(res.data.data) ? res.data.data : res.data.data.recommendations || [];
    }
  } catch (err) {
    // Graceful offline fallback
  }
  return null;
}

