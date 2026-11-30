import { FollowUpTask, Lead, Opportunity, Representative } from '@/types';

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
