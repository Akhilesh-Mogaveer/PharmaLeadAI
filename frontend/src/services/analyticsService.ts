import { FollowUpTask, Lead, Opportunity, Representative } from '@/types';
import {
  AnalyticsOverviewResult,
  ApiEnvelope,
  ConversionForecastResult,
  DriftReportResult,
  FraudRiskScreeningResult,
  LeadAnalyticsResult,
  LeadRankingResult,
  MonitoringPerformanceResult,
  OpportunityIntelligenceResult,
  OpportunityStageAnalyticsItem,
} from '@/types/api';
import { apiClient } from './apiClient';

/**
 * Phase 9 & 13 — Analytics & Transparent Rule-Based Opportunity Intelligence Service
 * Every funnel count, source attribution, territory KPI, and risk indicator is strictly
 * calculated from the live CRM records. Historical intake trajectory curves are explicitly
 * marked as illustrative synthetic demonstration series.
 */
/**
 * Lead lifecycle funnel. Stages are strictly nested (each stage is a subset of the
 * previous one) so stage-to-stage conversion can never exceed 100%.
 */
export function computeFunnelMetrics(leads: Lead[], opportunities: Opportunity[]) {
  const oppsByLead = new Map<string, Opportunity[]>();
  opportunities.forEach((o) => oppsByLead.set(o.leadId, [...(oppsByLead.get(o.leadId) || []), o]));

  const captured = leads;
  const enriched = captured.filter((l) => l.status !== 'New' && l.status !== 'Duplicate Review');
  const qualified = enriched.filter((l) => l.qualificationScore >= 65);
  const assigned = qualified.filter(
    (l) => Boolean(l.assignedRepId) || (oppsByLead.get(l.id) || []).some((o) => Boolean(o.assignedRepId))
  );
  const inPipeline = assigned.filter((l) => (oppsByLead.get(l.id) || []).some((o) => o.stage !== 'Lost'));
  const won = inPipeline.filter((l) => (oppsByLead.get(l.id) || []).some((o) => o.stage === 'Won'));

  return [
    { stage: 'Captured Leads', count: captured.length, fill: '#2F4A80' },
    { stage: 'Enriched & Deduped', count: enriched.length, fill: '#4F6FAE' },
    { stage: 'Qualified (≥65)', count: qualified.length, fill: '#0D9488' },
    { stage: 'Rep Assigned', count: assigned.length, fill: '#0F766E' },
    { stage: 'In Pipeline', count: inPipeline.length, fill: '#635BFF' },
    { stage: 'Closed Won', count: won.length, fill: '#16A37A' },
  ];
}

export function computeRepWorkloadData(representatives: Representative[]) {
  return representatives.map((r) => ({
    name: r.name.split(' ')[0] + ' ' + (r.name.split(' ')[1]?.[0] || '') + '.',
    fullName: r.name,
    city: r.city,
    activeLeads: r.activeLeads,
    spareCapacity: Math.max(0, r.maxCapacity - r.activeLeads),
    conversionRate: r.conversionRatePct,
  }));
}

export interface OpportunityRiskAssessment {
  opportunityId: string;
  organizationName: string;
  leadId: string;
  stage: string;
  valueLakhs: number;
  riskLevel: 'High' | 'Medium' | 'Low';
  supportingSignals: string[];
  dataFreshness: string;
  concentrationPct: number;
  recommendedAction: string;
}

export function computeOpportunityRiskIntelligence(
  opportunities: Opportunity[],
  leads: Lead[],
  tasks: FollowUpTask[]
): OpportunityRiskAssessment[] {
  const active = opportunities.filter((o) => o.stage !== 'Won' && o.stage !== 'Lost');
  const totalOpenLakhs = active.reduce((s, o) => s + o.estimatedValueLakhs, 0) || 1;

  return active.map((opp) => {
    const linkedLead = leads.find((l) => l.id === opp.leadId);
    const overdueTasks = tasks.filter(
      (t) =>
        (t.leadId === opp.leadId || t.organizationName === opp.organizationName) &&
        t.status === 'Overdue'
    );
    const concentrationPct = Math.round((opp.estimatedValueLakhs / totalOpenLakhs) * 100);

    const signals: string[] = [];
    let riskPoints = 0;

    if (opp.daysInStage >= 14) {
      riskPoints += 50;
      signals.push(`Stalled ${opp.daysInStage} days in ${opp.stage} without progression`);
    }
    if (overdueTasks.length > 0) {
      riskPoints += 30;
      signals.push(`${overdueTasks.length} overdue follow-up task(s) pending`);
    }
    if (linkedLead && linkedLead.consentStatus !== 'Granted') {
      riskPoints += 25;
      signals.push(`Consent status is "${linkedLead.consentStatus}" — promotional outreach gated`);
    }
    if (concentrationPct >= 40) {
      riskPoints += 15;
      signals.push(`High pipeline concentration (${concentrationPct}% of open value)`);
    }

    const riskLevel: 'High' | 'Medium' | 'Low' =
      riskPoints >= 50 ? 'High' : riskPoints >= 20 ? 'Medium' : 'Low';

    const recommendedAction =
      riskLevel === 'High'
        ? `Escalate ${opp.id} to Sales Manager & complete "${opp.nextActionSummary}" within 48h`
        : riskLevel === 'Medium'
        ? `Confirm committee milestone before ${opp.nextFollowUp}`
        : `Maintain scheduled follow-up (${opp.nextFollowUp}) with ${opp.assignedRepName}`;

    return {
      opportunityId: opp.id,
      organizationName: opp.organizationName,
      leadId: opp.leadId,
      stage: opp.stage,
      valueLakhs: opp.estimatedValueLakhs,
      riskLevel,
      supportingSignals:
        signals.length > 0
          ? signals
          : [`Active progression (${opp.daysInStage}d in ${opp.stage})`, `Score ${opp.leadScore}/100`],
      dataFreshness: opp.lastActivity,
      concentrationPct,
      recommendedAction,
    };
  });
}

export function computeSourceAttribution(leads: Lead[], opportunities: Opportunity[]) {
  const oppLeadIds = new Set(opportunities.filter((o) => o.stage !== 'Lost').map((o) => o.leadId));
  const map = new Map<string, { source: string; leads: number; opportunities: number; valueLakhs: number }>();

  for (const l of leads) {
    const cur = map.get(l.leadSource) || {
      source: l.leadSource,
      leads: 0,
      opportunities: 0,
      valueLakhs: 0,
    };
    cur.leads += 1;
    if (oppLeadIds.has(l.id)) {
      const opp = opportunities.find((o) => o.leadId === l.id && o.stage !== 'Lost');
      cur.opportunities += 1;
      cur.valueLakhs += opp ? opp.estimatedValueLakhs : 0;
    }
    map.set(l.leadSource, cur);
  }
  return Array.from(map.values()).sort((a, b) => b.valueLakhs - a.valueLakhs);
}

/* ---------- Live FastAPI Analytics, Prediction (Phases 6 & 8) & Monitoring (Phase 7) APIs ---------- */

export async function fetchAnalyticsOverviewApi(params?: {
  territory_id?: string;
  from_date?: string;
}): Promise<AnalyticsOverviewResult> {
  const res = await apiClient.get<ApiEnvelope<AnalyticsOverviewResult>>('/analytics/overview', { params });
  return res.data.data;
}

export async function fetchAnalyticsLeadsApi(territoryId?: string): Promise<LeadAnalyticsResult> {
  const res = await apiClient.get<ApiEnvelope<LeadAnalyticsResult>>('/analytics/leads', {
    params: territoryId ? { territory_id: territoryId } : undefined,
  });
  return res.data.data;
}

export async function fetchAnalyticsOpportunitiesApi(): Promise<OpportunityStageAnalyticsItem[]> {
  const res = await apiClient.get<ApiEnvelope<OpportunityStageAnalyticsItem[]>>('/analytics/opportunities');
  return res.data.data || [];
}

export async function fetchAnalyticsRepsApi(): Promise<any[]> {
  const res = await apiClient.get<ApiEnvelope<any[]>>('/analytics/representatives');
  return res.data.data || [];
}

export async function fetchAnalyticsTerritoriesApi(): Promise<any[]> {
  const res = await apiClient.get<ApiEnvelope<any[]>>('/analytics/territories');
  return res.data.data || [];
}

export async function fetchOpportunityRiskIntelligenceApi(): Promise<OpportunityIntelligenceResult> {
  const res = await apiClient.get<ApiEnvelope<OpportunityIntelligenceResult>>('/predictions/intelligence');
  return res.data.data;
}

export async function forecastLeadConversionApi(
  leadId: string,
  features: Record<string, unknown> = {}
): Promise<ConversionForecastResult> {
  const res = await apiClient.post<ApiEnvelope<any>>('/predictions/lead-conversion', {
    lead_id: leadId,
    features,
  });
  const d = res.data.data || {};
  return {
    lead_id: d.lead_id ?? d.leadId ?? leadId,
    conversion_probability: Number(d.conversion_probability ?? d.conversionProbability ?? 0),
    predicted_label: d.predicted_label ?? d.predictedLabel ?? null,
    confidence: Number(d.confidence ?? 0),
    confidence_interval_95: d.confidence_interval_95 ?? d.confidenceInterval95 ?? null,
    prediction_tier: d.prediction_tier ?? d.predictionTier ?? 'Moderate',
    top_drivers: Array.isArray(d.top_drivers ?? d.topDrivers) ? (d.top_drivers ?? d.topDrivers) : [],
    explanation: d.explanation ?? {},
    data_quality_warnings: Array.isArray(d.data_quality_warnings ?? d.dataQualityWarnings)
      ? (d.data_quality_warnings ?? d.dataQualityWarnings)
      : [],
    calibrated: Boolean(d.calibrated ?? true),
    model_name: d.model_name ?? d.modelName,
    model_version: d.model_version ?? d.modelVersion ?? 'v1.0.0',
    source_service: d.source_service ?? d.sourceService,
    input_reference: d.input_reference ?? d.inputReference,
    is_fallback: Boolean(d.is_fallback ?? d.isFallback ?? false),
    fallback_reason: d.fallback_reason ?? d.fallbackReason ?? null,
    prediction_id: d.prediction_id ?? d.predictionId ?? null,
    generated_at: d.generated_at ?? d.generatedAt,
  };
}

export async function rankCommercialLeadsApi(limit = 50): Promise<LeadRankingResult> {
  const res = await apiClient.post<ApiEnvelope<any>>('/predictions/lead-ranking', null, {
    params: { limit },
  });
  const d = res.data.data || {};
  const rawList: any[] = Array.isArray(d.ranked_leads ?? d.rankedLeads) ? (d.ranked_leads ?? d.rankedLeads) : [];
  return {
    ranked_leads: rawList.map((item: any, idx: number) => ({
      rank: Number(item.rank ?? idx + 1),
      lead_id: item.lead_id ?? item.leadId ?? '',
      lead_code: item.lead_code ?? item.leadCode,
      organization_name: item.organization_name ?? item.organizationName,
      conversion_probability: Number(item.conversion_probability ?? item.conversionProbability ?? 0),
      prediction_tier: item.prediction_tier ?? item.predictionTier ?? 'Moderate',
      priority_tier: item.priority_tier ?? item.priorityTier,
      top_drivers: Array.isArray(item.top_drivers ?? item.topDrivers) ? (item.top_drivers ?? item.topDrivers) : [],
    })),
    total_evaluated: Number(d.total_evaluated ?? d.totalEvaluated ?? rawList.length),
    model_version: d.model_version ?? d.modelVersion,
    is_fallback: Boolean(d.is_fallback ?? d.isFallback ?? false),
    fallback_reason: d.fallback_reason ?? d.fallbackReason ?? null,
    generated_at: d.generated_at ?? d.generatedAt,
  };
}

export async function screenPharmaRiskApi(
  leadId: string,
  features: Record<string, unknown> = {}
): Promise<FraudRiskScreeningResult> {
  const res = await apiClient.post<ApiEnvelope<any>>('/predictions/risk-screening', {
    lead_id: leadId,
    features,
  });
  const d = res.data.data || {};
  return {
    assessment_id: d.assessment_id ?? d.assessmentId ?? null,
    lead_id: d.lead_id ?? d.leadId ?? leadId,
    compliance_risk_level: d.compliance_risk_level ?? d.complianceRiskLevel ?? 'LOW',
    ai_overall_risk_level: d.ai_overall_risk_level ?? d.aiOverallRiskLevel,
    anomaly_score: Number(d.anomaly_score ?? d.anomalyScore ?? 0),
    review_priority_queue: d.review_priority_queue ?? d.reviewPriorityQueue ?? 'STANDARD_REVIEW',
    ai_review_priority: d.ai_review_priority ?? d.aiReviewPriority,
    flagged_signals: Array.isArray(d.flagged_signals ?? d.flaggedSignals) ? (d.flagged_signals ?? d.flaggedSignals) : [],
    is_quarantined: Boolean(d.is_quarantined ?? d.isQuarantined ?? false),
    human_investigation_required: Boolean(d.human_investigation_required ?? d.humanInvestigationRequired ?? true),
    dimension_scores: d.dimension_scores ?? d.dimensionScores ?? {},
    mitigating_factors: Array.isArray(d.mitigating_factors ?? d.mitigatingFactors)
      ? (d.mitigating_factors ?? d.mitigatingFactors)
      : [],
    missing_critical_evidence: Array.isArray(d.missing_critical_evidence ?? d.missingCriticalEvidence)
      ? (d.missing_critical_evidence ?? d.missingCriticalEvidence)
      : [],
    contradictory_evidence: Array.isArray(d.contradictory_evidence ?? d.contradictoryEvidence)
      ? (d.contradictory_evidence ?? d.contradictoryEvidence)
      : [],
    recommended_actions: Array.isArray(d.recommended_actions ?? d.recommendedActions)
      ? (d.recommended_actions ?? d.recommendedActions)
      : [],
    compliance_disclaimer: d.compliance_disclaimer ?? d.complianceDisclaimer,
    model_version: d.model_version ?? d.modelVersion,
    source_service: d.source_service ?? d.sourceService,
    input_reference: d.input_reference ?? d.inputReference,
    is_fallback: Boolean(d.is_fallback ?? d.isFallback ?? false),
    fallback_reason: d.fallback_reason ?? d.fallbackReason ?? null,
    generated_at: d.generated_at ?? d.generatedAt,
  };
}

export async function fetchMonitoringHealthApi(): Promise<any> {
  const res = await apiClient.get<ApiEnvelope<any>>('/monitoring/health');
  return res.data.data;
}

export async function fetchMonitoringPerformanceApi(
  modelName = 'conversion_model',
  modelVersion = 'v1.0.0'
): Promise<MonitoringPerformanceResult> {
  const res = await apiClient.get<ApiEnvelope<any>>('/monitoring/performance', {
    params: { model_name: modelName, model_version: modelVersion },
  });
  const d = res.data.data || {};
  return {
    ...d,
    model_name: d.model_name ?? d.modelName ?? modelName,
    model_version: d.model_version ?? d.modelVersion ?? modelVersion,
    evaluated_predictions: d.evaluated_predictions ?? d.evaluatedPredictions ?? 0,
    accuracy: d.accuracy ?? null,
    calibration_error: d.calibration_error ?? d.calibrationError ?? null,
    is_fallback: Boolean(d.is_fallback ?? d.isFallback ?? false),
  };
}

export async function runMonitoringDriftApi(limit = 50): Promise<DriftReportResult> {
  const res = await apiClient.post<ApiEnvelope<any>>('/monitoring/drift', null, {
    params: { limit },
  });
  const d = res.data.data || {};
  return {
    ...d,
    drift_detected: Boolean(d.drift_detected ?? d.driftDetected ?? false),
    overall_drift_severity: d.overall_drift_severity ?? d.overallDriftSeverity ?? 'Low',
    recommendation: d.recommendation ?? d.summary ?? 'Features aligned with baseline distribution.',
    is_fallback: Boolean(d.is_fallback ?? d.isFallback ?? false),
  };
}

export async function submitPredictionFeedbackApi(payload: {
  prediction_id: string;
  lead_id: string;
  feedback_category: string;
  feedback_source?: string;
  actual_outcome?: unknown;
  predicted_outcome?: unknown;
  predicted_probability?: number;
  correction_explanation?: string;
}): Promise<any> {
  const res = await apiClient.post<ApiEnvelope<any>>('/monitoring/feedback', payload);
  return res.data.data;
}
