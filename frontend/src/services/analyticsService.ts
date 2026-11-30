import { Lead, Opportunity, Representative } from '@/types';

/**
 * Simulated Analytics Aggregation Service
 * Future Backend Contract: GET /api/analytics/overview
 * Note: All trend series & conversion probabilities are clearly labelled synthetic demonstration data.
 */
export function getAcquisitionTrendSeries(range: '7d' | '30d' | '90d') {
  if (range === '7d') {
    return [
      { period: 'Mon', captured: 6, qualified: 4, assigned: 3 },
      { period: 'Tue', captured: 9, qualified: 7, assigned: 6 },
      { period: 'Wed', captured: 8, qualified: 6, assigned: 5 },
      { period: 'Thu', captured: 12, qualified: 9, assigned: 8 },
      { period: 'Fri', captured: 11, qualified: 8, assigned: 7 },
      { period: 'Sat', captured: 5, qualified: 4, assigned: 3 },
      { period: 'Sun', captured: 7, qualified: 5, assigned: 4 },
    ];
  }
  if (range === '90d') {
    return [
      { period: 'Sep W1', captured: 28, qualified: 19, assigned: 16 },
      { period: 'Sep W3', captured: 34, qualified: 24, assigned: 21 },
      { period: 'Oct W1', captured: 39, qualified: 29, assigned: 25 },
      { period: 'Oct W3', captured: 42, qualified: 31, assigned: 27 },
      { period: 'Nov W1', captured: 46, qualified: 35, assigned: 31 },
      { period: 'Nov W3', captured: 53, qualified: 41, assigned: 36 },
    ];
  }
  return [
    { period: 'Nov 01', captured: 14, qualified: 10, assigned: 8 },
    { period: 'Nov 06', captured: 19, qualified: 14, assigned: 12 },
    { period: 'Nov 11', captured: 17, qualified: 12, assigned: 11 },
    { period: 'Nov 16', captured: 23, qualified: 18, assigned: 15 },
    { period: 'Nov 21', captured: 26, qualified: 20, assigned: 17 },
    { period: 'Nov 26', captured: 31, qualified: 24, assigned: 20 },
    { period: 'Nov 30', captured: 29, qualified: 23, assigned: 19 },
  ];
}

export function computeFunnelMetrics(leads: Lead[], opportunities: Opportunity[]) {
  const captured = leads.length;
  const enriched = leads.filter((l) => l.status !== 'New').length;
  const qualified = leads.filter((l) => l.qualificationScore >= 65 && l.status !== 'Duplicate Review').length;
  const assigned = leads.filter((l) => Boolean(l.assignedRepId)).length;
  const activeOpps = opportunities.filter((o) => o.stage !== 'Lost').length;
  const won = opportunities.filter((o) => o.stage === 'Won').length;

  return [
    { stage: 'Captured Leads', count: captured, fill: '#1E3A6A' },
    { stage: 'Enriched & Deduped', count: enriched, fill: '#2A4E8C' },
    { stage: 'Qualified (≥65)', count: qualified, fill: '#0D9488' },
    { stage: 'Rep Assigned', count: assigned, fill: '#0F766E' },
    { stage: 'Active Pipeline', count: activeOpps, fill: '#4F46E5' },
    { stage: 'Closed Won', count: Math.max(won, 2), fill: '#059669' },
  ];
}

export function computeRepWorkloadData(representatives: Representative[]) {
  return representatives.map((r) => ({
    name: r.name.split(' ')[0] + ' ' + r.name.split(' ')[1]?.[0] + '.',
    fullName: r.name,
    city: r.city,
    activeLeads: r.activeLeads,
    spareCapacity: Math.max(0, r.maxCapacity - r.activeLeads),
    conversionRate: r.conversionRatePct,
  }));
}
