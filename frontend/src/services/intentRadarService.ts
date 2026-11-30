import { apiClient } from './apiClient';
import {
  CreateOppFromSignalRequest,
  IntentRadarAnalytics,
  IntentSignal,
  LinkSignalToLeadRequest,
} from '@/types/intentRadar';

/**
 * Pharmaceutical Buying Intent Radar API Service
 * Contract:
 * - GET  /api/intent-radar/signals
 * - GET  /api/intent-radar/analytics
 * - POST /api/intent-radar/signals/{id}/verify
 * - POST /api/intent-radar/signals/{id}/link-lead
 * - POST /api/intent-radar/signals/{id}/convert-opportunity
 * - POST /api/intent-radar/signals/{id}/dismiss
 * Gracefully falls back to development mock data when endpoints are offline.
 */

export interface IntentServiceResult<T> {
  data: T;
  isMockFallback: boolean;
  error?: string;
}

const STORAGE_INTENT_KEY = 'pharmalead_ai_dev_intent_signals_v3';

export async function fetchIntentSignals(): Promise<IntentServiceResult<IntentSignal[]>> {
  try {
    const res = await apiClient.get<IntentSignal[]>('/intent-radar/signals');
    return { data: res.data, isMockFallback: false };
  } catch (err: unknown) {
    const signals = getSavedOrInitialMockSignals();
    return {
      data: signals,
      isMockFallback: true,
      error: err instanceof Error ? err.message : 'Backend unavailable. Loaded development intent signals mock data.',
    };
  }
}

export async function fetchIntentAnalytics(): Promise<IntentServiceResult<IntentRadarAnalytics>> {
  try {
    const res = await apiClient.get<IntentRadarAnalytics>('/intent-radar/analytics');
    return { data: res.data, isMockFallback: false };
  } catch (err: unknown) {
    const signals = getSavedOrInitialMockSignals();
    const analytics = computeMockIntentAnalytics(signals);
    return {
      data: analytics,
      isMockFallback: true,
      error: err instanceof Error ? err.message : 'Backend unavailable. Calculated analytics from development signals.',
    };
  }
}

export async function verifyIntentSignal(
  signalId: string,
  reviewer: string,
  notes: string
): Promise<{ success: boolean; signalId: string; verifiedBy: string; verifiedAt: string }> {
  try {
    const res = await apiClient.post(`/intent-radar/signals/${signalId}/verify`, { reviewer, notes });
    return res.data;
  } catch {
    // Development mock state update
    const signals = getSavedOrInitialMockSignals();
    const now = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const updated = signals.map((s) =>
      s.id === signalId
        ? {
            ...s,
            verificationStatus: 'Verified' as const,
            verifiedBy: reviewer,
            verifiedAt: now,
          }
        : s
    );
    saveMockSignals(updated);
    return {
      success: true,
      signalId,
      verifiedBy: reviewer,
      verifiedAt: now,
    };
  }
}

export async function linkSignalToLead(
  signalId: string,
  payload: LinkSignalToLeadRequest,
  leadName?: string
): Promise<{ success: boolean; signalId: string; leadId: string }> {
  try {
    const res = await apiClient.post(`/intent-radar/signals/${signalId}/link-lead`, payload);
    return res.data;
  } catch {
    const signals = getSavedOrInitialMockSignals();
    const updated = signals.map((s) =>
      s.id === signalId
        ? {
            ...s,
            matchedLeadId: payload.leadId,
            matchedLeadName: leadName || `Lead ${payload.leadId}`,
          }
        : s
    );
    saveMockSignals(updated);
    return {
      success: true,
      signalId,
      leadId: payload.leadId,
    };
  }
}

export async function convertSignalToOpportunity(
  signalId: string,
  payload: CreateOppFromSignalRequest
): Promise<{ success: boolean; signalId: string; opportunityId: string }> {
  try {
    const res = await apiClient.post(`/intent-radar/signals/${signalId}/convert-opportunity`, payload);
    return res.data;
  } catch {
    const signals = getSavedOrInitialMockSignals();
    const oppId = `OPP-${Math.floor(390 + Math.random() * 89)}`;
    const updated = signals.map((s) =>
      s.id === signalId ? { ...s, linkedOpportunityId: oppId } : s
    );
    saveMockSignals(updated);
    return {
      success: true,
      signalId,
      opportunityId: oppId,
    };
  }
}

export async function dismissIntentSignal(signalId: string): Promise<{ success: boolean; signalId: string }> {
  try {
    const res = await apiClient.post(`/intent-radar/signals/${signalId}/dismiss`);
    return res.data;
  } catch {
    const signals = getSavedOrInitialMockSignals();
    const updated = signals.map((s) =>
      s.id === signalId ? { ...s, dismissed: true } : s
    );
    saveMockSignals(updated);
    return {
      success: true,
      signalId,
    };
  }
}

/**
 * Isolated Development Mock Data Store & Analytics
 */

function getSavedOrInitialMockSignals(): IntentSignal[] {
  try {
    const raw = localStorage.getItem(STORAGE_INTENT_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // fallback
  }
  return initialMockSignals;
}

function saveMockSignals(signals: IntentSignal[]) {
  try {
    localStorage.setItem(STORAGE_INTENT_KEY, JSON.stringify(signals));
  } catch {
    // ignore
  }
}

export const initialMockSignals: IntentSignal[] = [
  // 1. Hospital Expansion
  {
    id: 'SIG-801',
    organizationName: 'Kempegowda Institute of Oncology & Research',
    city: 'Bengaluru',
    state: 'Karnataka',
    category: 'Hospital expansion',
    headline: 'Groundbreaking for 240-Bed Specialized Solid Tumour Cancer Pavilion',
    summary: 'Announced construction of a 6-story dedicated surgical & molecular oncology wing with 4 modular cleanrooms and clinical genomics suite.',
    observedDate: '2026-11-25',
    source: 'Karnataka State Health Services Gazette & Institutional Press Release',
    verificationStatus: 'Verified',
    verifiedBy: 'State Health Authority Bulletin #KA-2026-99',
    verifiedAt: '2026-11-26 11:00',
    dismissed: false,
    matchedLeadId: 'LEAD-1002',
    matchedLeadName: 'Kempegowda Institute of Oncology & Diagnostics',
    linkedOpportunityId: null,
    observed: {
      factualExcerpt: 'Tender sanction notice #HOSP-EXP-2026-88 approved ₹38 Crore capital outlay for 240 oncology inpatient beds, 12 ICU suites, and centralized cold-chain diagnostic infrastructure.',
      sourceName: 'State Public Works & Health Directorate Bulletin',
      sourceCitationRef: 'SPWD/HEALTH/2026/BLR-09',
      filingDate: '2026-11-20',
      documentType: 'State Gazette',
      declaredScaleOrCapacity: '240 Inpatient Beds, 4 Modular Theatres, 1 Genomics Suite',
    },
    inferred: {
      intentScore: 94,
      urgency: 'Immediate',
      confidence: 'High',
      estimatedBudgetINR: 95,
      targetTherapeuticArea: 'Oncology',
      targetProductCategory: 'OncoTrack Comprehensive NGS Assay Suite',
      inferenceRationale: 'Hospital expansion includes dedicated molecular pathology cleanrooms scheduled for commissioning within 90 days; immediate reagent-rental sequencer requirement.',
    },
  },

  // 2. Public Tender
  {
    id: 'SIG-802',
    organizationName: 'All India Institute of Medical Sciences (AIIMS) Cluster',
    city: 'Delhi',
    state: 'Delhi NCR',
    category: 'Public tenders',
    headline: 'Global GeM EOI for Multiplex High-Throughput PCR Diagnostic Analyzers',
    summary: 'Government e-Marketplace open tender published for annual rate-contract procurement of automated viral & molecular extraction platforms.',
    observedDate: '2026-11-28',
    source: 'Government e-Marketplace (GeM) Tender Notice #GEM-2026-B-88124',
    verificationStatus: 'Verified',
    verifiedBy: 'Central Procurement Verification Desk',
    verifiedAt: '2026-11-28 14:30',
    dismissed: false,
    matchedLeadId: 'LEAD-1009',
    matchedLeadName: 'AIIMS Research & Central Diagnostics',
    linkedOpportunityId: null,
    observed: {
      factualExcerpt: 'GeM Tender Bulletin specification item 14.2: Supply, installation, testing, and 3-year reagent supply contract for 4 automated real-time multiplex systems with minimum 96-well throughput.',
      sourceName: 'GeM Government Portal',
      sourceCitationRef: 'GEM/2026/B/88124/R1',
      sourceUrl: 'https://gem.gov.in/tenders/GEM-2026-B-88124',
      filingDate: '2026-11-27',
      documentType: 'GeM Portal EOI',
      declaredScaleOrCapacity: '4 High-Throughput PCR Platforms with 120,000 Annual Test Cartridges',
    },
    inferred: {
      intentScore: 91,
      urgency: 'Immediate',
      confidence: 'High',
      estimatedBudgetINR: 120,
      targetTherapeuticArea: 'Diagnostics',
      targetProductCategory: 'PathoRapid Multiplex PCR System',
      inferenceRationale: 'Mandatory technical submission deadline is December 22, 2026. Vendor demonstration required in technical qualification round.',
    },
  },

  // 3. Procurement Announcements
  {
    id: 'SIG-803',
    organizationName: 'ABC Multispecialty Hospital',
    city: 'Bengaluru',
    state: 'Karnataka',
    category: 'Procurement announcements',
    headline: 'Annual Molecular Pathology Formulary Rate Contract RFP Released',
    summary: 'Hospital Purchase Committee issued procurement notice inviting sealed quotations for solid-tumour liquid biopsy and tissue NGS reagent rentals.',
    observedDate: '2026-11-24',
    source: 'ABC Hospital Official Procurement Bulletin & Vendor Notice Board',
    verificationStatus: 'Verified',
    verifiedBy: 'Field Oncology Specialist Ananya Rao',
    verifiedAt: '2026-11-25 09:30',
    dismissed: false,
    matchedLeadId: 'LEAD-1001',
    matchedLeadName: 'ABC Multispecialty Hospital',
    linkedOpportunityId: 'OPP-301',
    observed: {
      factualExcerpt: 'RFP-DIAG-2026-Q4 published in hospital administration desk: Seeking technical specs for 500+ somatic mutation oncology gene panels compatible with Illumina benchtop sequencers.',
      sourceName: 'Hospital Procurement Gazette',
      sourceCitationRef: 'ABC/PROC/2026/Q4-88',
      filingDate: '2026-11-22',
      documentType: 'Tender Bulletin',
      declaredScaleOrCapacity: 'Estimated 800 Solid Tumour Profiles Annually',
    },
    inferred: {
      intentScore: 96,
      urgency: 'Immediate',
      confidence: 'High',
      estimatedBudgetINR: 85,
      targetTherapeuticArea: 'Oncology',
      targetProductCategory: 'OncoTrack Comprehensive NGS Assay Suite',
      inferenceRationale: 'Direct alignment with active demo scheduled on Dec 2 with Dr. Arvind Deshmukh.',
    },
  },
];

function computeMockIntentAnalytics(signals: IntentSignal[]): IntentRadarAnalytics {
  const active = signals.filter((s) => !s.dismissed);
  const total = active.length;
  const unlinked = active.filter((s) => !s.matchedLeadId).length;
  const verified = active.filter((s) => s.verificationStatus === 'Verified').length;
  const surging = active.filter((s) => s.inferred.intentScore >= 85).length;

  // Category stats
  const catMap: Record<string, { count: number; totalScore: number; totalBudget: number }> = {};
  active.forEach((s) => {
    if (!catMap[s.category]) catMap[s.category] = { count: 0, totalScore: 0, totalBudget: 0 };
    catMap[s.category].count += 1;
    catMap[s.category].totalScore += s.inferred.intentScore;
    catMap[s.category].totalBudget += s.inferred.estimatedBudgetINR;
  });

  const categories = Object.entries(catMap).map(([category, val]) => ({
    category: category as IntentSignal['category'],
    count: val.count,
    avgIntentScore: Math.round(val.totalScore / val.count),
    totalEstimatedLakhs: val.totalBudget,
  }));

  // Location stats
  const locMap: Record<string, { city: string; state: string; signalCount: number; highIntentCount: number; dominantCategory: IntentSignal['category'] }> = {};
  active.forEach((s) => {
    if (!locMap[s.city]) {
      locMap[s.city] = { city: s.city, state: s.state, signalCount: 0, highIntentCount: 0, dominantCategory: s.category };
    }
    locMap[s.city].signalCount += 1;
    if (s.inferred.intentScore >= 80) locMap[s.city].highIntentCount += 1;
  });

  const locations = Object.values(locMap);

  // Trend points
  const trendSeries = [
    { period: 'Nov 01-07', observedSignals: 3, highIntentSignals: 2, linkedLeadsCount: 1 },
    { period: 'Nov 08-14', observedSignals: 5, highIntentSignals: 3, linkedLeadsCount: 2 },
    { period: 'Nov 15-21', observedSignals: 6, highIntentSignals: 4, linkedLeadsCount: 3 },
    { period: 'Nov 22-28', observedSignals: 7, highIntentSignals: 5, linkedLeadsCount: 5 },
  ];

  return {
    totalSignals: total,
    unlinkedCount: unlinked,
    verifiedCount: verified,
    surgingCount: surging,
    categories,
    locations,
    trendSeries,
    lastScannedAt: '2026-11-30 14:00 IST',
  };
}
