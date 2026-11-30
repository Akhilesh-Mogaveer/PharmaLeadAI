import { ExplainableScore, Lead, LeadScoringWeightConfig, PriorityLevel } from '@/types';

/**
 * Simulated Explainable Lead Scoring Service
 * Future Backend Contract: GET /api/leads/{id}/score & POST /api/leads
 * Computes deterministic, transparent factor scores using configured admin weights.
 */
export function calculateExplainableLeadScore(
  input: Partial<Lead>,
  weights: LeadScoringWeightConfig
): { score: number; priority: PriorityLevel; details: ExplainableScore } {
  const totalConfigured =
    weights.organizationFit +
    weights.purchaseIntent +
    weights.engagement +
    weights.businessPotential +
    weights.sourceAndHistory || 100;

  // 1. Organization Fit ratio
  let orgFitRatio = 0.7;
  if (input.entityType === 'Multispecialty Hospital' || input.entityType === 'Research Institution') {
    orgFitRatio = 0.92;
  } else if (input.entityType === 'Distributor' || input.entityType === 'Specialty Clinic') {
    orgFitRatio = 0.85;
  } else if (input.entityType === 'Diagnostic Laboratory') {
    orgFitRatio = 0.8;
  } else {
    orgFitRatio = 0.55;
  }

  // 2. Purchase Intent ratio
  let intentRatio = 0.5;
  if (input.purchaseIntent === 'High - Immediate Evaluation') intentRatio = 0.93;
  else if (input.purchaseIntent === 'Medium - Quarterly Cycle') intentRatio = 0.7;
  else intentRatio = 0.4;

  // 3. Engagement ratio
  let engRatio = 0.72;
  if (input.leadSource === 'Product Demo Request' || input.leadSource === 'Medical Congress (APICON / ASCO India)') {
    engRatio = 0.9;
  } else if (input.leadSource === 'Institutional Tender Portal') {
    engRatio = 0.82;
  } else if (input.leadSource === 'CSV Bulk Import') {
    engRatio = 0.6;
  }

  // 4. Business potential ratio
  const potVal = Number(input.estimatedPotentialINR || 25);
  const potRatio = potVal >= 75 ? 0.94 : potVal >= 40 ? 0.8 : potVal >= 20 ? 0.65 : 0.42;

  // 5. Source & history ratio
  const histRatio = input.consentStatus === 'Granted' ? 0.85 : 0.6;

  const orgMax = Math.round((weights.organizationFit * 100) / totalConfigured);
  const intentMax = Math.round((weights.purchaseIntent * 100) / totalConfigured);
  const engMax = Math.round((weights.engagement * 100) / totalConfigured);
  const potMax = Math.round((weights.businessPotential * 100) / totalConfigured);
  const histMax = Math.max(5, 100 - (orgMax + intentMax + engMax + potMax));

  const orgScore = Math.min(orgMax, Math.round(orgMax * orgFitRatio));
  const intentScore = Math.min(intentMax, Math.round(intentMax * intentRatio));
  const engScore = Math.min(engMax, Math.round(engMax * engRatio));
  const potScore = Math.min(potMax, Math.round(potMax * potRatio));
  const histScore = Math.min(histMax, Math.round(histMax * histRatio));

  const totalScore = Math.min(99, orgScore + intentScore + engScore + potScore + histScore);
  const priority: PriorityLevel = totalScore >= 80 ? 'Hot' : totalScore >= 60 ? 'Warm' : 'Cold';

  const missing: string[] = [];
  if (!input.department) missing.push('Specific clinical/procurement department name');
  if (!input.procurementCycle) missing.push('Institutional purchase committee cycle date');
  if (!input.registrationId) missing.push('Hospital / Drug License Registration ID');

  const completeness = Math.max(64, 96 - missing.length * 9);

  const positives: string[] = [];
  if (orgFitRatio >= 0.85) positives.push(`Strong institutional segment fit (${input.entityType})`);
  if (intentRatio >= 0.9) positives.push('High immediate evaluation purchase intent');
  if (potVal >= 40) positives.push(`Substantial illustrative commercial potential (₹${potVal} L)`);
  if (input.consentStatus === 'Granted') positives.push('Explicit communication consent verified');

  const negatives: string[] = [];
  if (intentRatio < 0.5) negatives.push('Exploratory timeline — requires nurturing before field allocation');
  if (input.consentStatus !== 'Granted') negatives.push(`Consent status is ${input.consentStatus} — outbound promotional outreach gated`);

  return {
    score: totalScore,
    priority,
    details: {
      totalScore,
      dataCompleteness: completeness,
      summaryExplanation: `${priority} qualification (${totalScore}/100) based on ${input.entityType} alignment in ${input.therapeuticArea}, ${input.purchaseIntent?.toLowerCase()} signal via ${input.leadSource}, and ₹${potVal} L illustrative potential.`,
      calculatedAt: new Date().toISOString(),
      factors: [
        {
          category: 'Organization Fit',
          score: orgScore,
          maxScore: orgMax,
          weightPct: orgMax,
          rationale: 'Alignment of institution type and therapeutic specialty.',
          rawInputLabel: 'Entity & Specialty',
          rawInputValue: `${input.entityType} • ${input.therapeuticArea}`,
        },
        {
          category: 'Purchase Intent',
          score: intentScore,
          maxScore: intentMax,
          weightPct: intentMax,
          rationale: 'Declared evaluation urgency and procurement readiness.',
          rawInputLabel: 'Intent Signal',
          rawInputValue: input.purchaseIntent || 'Medium - Quarterly Cycle',
        },
        {
          category: 'Engagement',
          score: engScore,
          maxScore: engMax,
          weightPct: engMax,
          rationale: 'Channel intent depth and stakeholder specificity.',
          rawInputLabel: 'Acquisition Source',
          rawInputValue: input.leadSource || 'Field Rep Capture',
        },
        {
          category: 'Business Potential',
          score: potScore,
          maxScore: potMax,
          weightPct: potMax,
          rationale: 'Estimated annualised institutional contract value.',
          rawInputLabel: 'Estimated Value',
          rawInputValue: `₹${potVal.toFixed(1)} Lakhs`,
        },
        {
          category: 'Source & History',
          score: histScore,
          maxScore: histMax,
          weightPct: histMax,
          rationale: 'Source quality and governance readiness.',
          rawInputLabel: 'Consent & Channel',
          rawInputValue: `${input.consentStatus || 'Granted'}`,
        },
      ],
      positiveSignals: positives.length ? positives : ['Standard institutional profile captured'],
      negativeSignals: negatives,
      missingInformation: missing,
    },
  };
}
