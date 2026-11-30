import {
  AssignmentWeightConfig,
  Lead,
  RepCandidateEvaluation,
  Representative,
} from '@/types';

/**
 * Simulated Frontend Assignment Recommendation Service
 * Future Backend Contract: POST /api/assignments/recommend
 * Uses configurable weights and hard eligibility constraints.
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

      // Hard eligibility filter 1: Territory coverage
      const territoryMatches =
        rep.territory === lead.territory ||
        rep.city.toLowerCase() === lead.city.toLowerCase();
      if (!territoryMatches) {
        constraintFailures.push(`Outside assigned territory (${rep.territory})`);
      } else {
        matchReasons.push(`Territory match (${lead.city})`);
      }

      // Hard eligibility filter 2: Representative availability & capacity limit
      if (rep.availability === 'On Leave') {
        constraintFailures.push('Representative currently on leave');
      }
      if (rep.activeLeads >= rep.maxCapacity || rep.availability === 'At Capacity') {
        constraintFailures.push(`Capacity limit reached (${rep.activeLeads}/${rep.maxCapacity} active leads)`);
      }

      // Weighted dimension 1: Therapeutic specialization
      let specRatio = 0.25;
      if (rep.primarySpecialty === lead.therapeuticArea) {
        specRatio = 1.0;
        matchReasons.push(`Primary ${lead.therapeuticArea} specialization`);
      } else if (rep.secondarySpecialties.includes(lead.therapeuticArea)) {
        specRatio = 0.72;
        matchReasons.push(`Secondary ${lead.therapeuticArea} expertise`);
      } else {
        matchReasons.push(`Lower therapeutic relevance (${rep.primarySpecialty})`);
      }

      // Weighted dimension 2: Customer segment expertise
      const segRatio = rep.segmentFocus.includes(lead.entityType) ? 1.0 : 0.45;
      if (segRatio === 1.0) {
        matchReasons.push(`${lead.entityType} segment experience`);
      }

      // Weighted dimension 3: Spare capacity
      const freeSlots = Math.max(0, rep.maxCapacity - rep.activeLeads);
      const capRatio = Math.min(1, freeSlots / Math.max(1, rep.maxCapacity * 0.5));
      if (freeSlots >= 3) {
        matchReasons.push(`Available capacity (${freeSlots} open slots)`);
      } else if (freeSlots > 0) {
        matchReasons.push(`Limited spare capacity (${freeSlots} slot remaining)`);
      }

      // Weighted dimension 4: Previous account relationship
      const hasRel = rep.existingOrgIds.includes(lead.organizationId);
      const relRatio = hasRel ? 1.0 : 0.2;
      if (hasRel) {
        matchReasons.push('Existing institutional customer relationship');
      }

      // Weighted dimension 5: Recent conversion & response performance
      const perfRatio = Math.min(1, rep.conversionRatePct / 42);

      const specPoints = Math.round((specRatio * weights.therapeuticSpecialization * 100) / totalWeight);
      const segPoints = Math.round((segRatio * weights.customerSegmentExpertise * 100) / totalWeight);
      const capPoints = Math.round((capRatio * weights.spareCapacity * 100) / totalWeight);
      const relPoints = Math.round((relRatio * weights.previousRelationship * 100) / totalWeight);
      const perfPoints = Math.round((perfRatio * weights.recentPerformance * 100) / totalWeight);

      const rawTotal = Math.min(99, specPoints + segPoints + capPoints + relPoints + perfPoints);
      const eligible = constraintFailures.length === 0;

      return {
        repId: rep.id,
        repName: rep.name,
        city: rep.city,
        territory: rep.territory,
        specialty: rep.primarySpecialty,
        eligible,
        totalMatchScore: eligible ? rawTotal : Math.min(54, Math.round(rawTotal * 0.55)),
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
