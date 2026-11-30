import { apiClient } from './apiClient';
import {
  ConflictingEvidenceItem,
  EvidenceEdge,
  EvidenceGraphResponse,
  EvidenceNode,
  VerifyEvidenceRequest,
  VerifyEvidenceResponse,
} from '@/types/evidenceGraph';
import { Lead } from '@/types/lead';

/**
 * Lead Evidence Graph API Service
 * Contract:
 * - GET  /api/leads/{id}/evidence-graph
 * - POST /api/leads/{id}/evidence/{nodeId}/verify
 * Connects to live backend when available; otherwise uses isolated development mock adapter.
 */

export interface EvidenceServiceResult {
  data: EvidenceGraphResponse;
  isMockFallback: boolean;
  error?: string;
}

export async function getLeadEvidenceGraph(
  leadId: string,
  leadContext?: Lead
): Promise<EvidenceServiceResult> {
  try {
    const response = await apiClient.get<EvidenceGraphResponse>(`/leads/${leadId}/evidence-graph`);
    return {
      data: response.data,
      isMockFallback: false,
    };
  } catch (err: unknown) {
    // Isolated Mock Adapter fallback when API is not responding
    const fallbackData = buildMockEvidenceGraph(leadId, leadContext);
    return {
      data: fallbackData,
      isMockFallback: true,
      error: err instanceof Error ? err.message : 'Backend endpoint unavailable. Loaded isolated development mock data.',
    };
  }
}

export async function verifyEvidenceNode(
  leadId: string,
  nodeId: string,
  payload: VerifyEvidenceRequest
): Promise<VerifyEvidenceResponse> {
  try {
    const response = await apiClient.post<VerifyEvidenceResponse>(
      `/leads/${leadId}/evidence/${nodeId}/verify`,
      payload
    );
    return response.data;
  } catch (err: unknown) {
    // Development fallback mock response
    console.info(`[Dev Mock Adapter] Marking node ${nodeId} as verified for lead ${leadId}`, payload);
    return {
      success: true,
      nodeId,
      updatedStatus: 'Verified',
      verifiedBy: payload.reviewerName || 'Field Medical Lead',
      verifiedAt: new Date().toISOString().replace('T', ' ').slice(0, 19),
      notes: payload.verificationNote,
    };
  }
}

/**
 * Isolated Development Mock Data Adapter
 * Seeded with pharmaceutical & life-sciences evidence entities, relationships and conflicts.
 */
export function buildMockEvidenceGraph(leadId: string, lead?: Lead): EvidenceGraphResponse {
  const orgName = lead?.organizationName || 'ABC Multispecialty Hospital';
  const therapeuticArea = lead?.therapeuticArea || 'Oncology';
  const productInterest = lead?.productInterest || 'OncoTrack Comprehensive NGS Assay Suite';
  const score = lead?.qualificationScore || 92;
  const priority = lead?.priority || 'Hot';
  const contactName = lead?.contactName || 'Dr. Arvind Deshmukh';
  const contactTitle = lead?.contactTitle || 'Director of Oncology Services & Tumour Board Chair';
  const city = lead?.city || 'Bengaluru';
  const registrationId = lead?.registrationId || 'KA-BLR-HOSP-88412';
  const consentStatus = lead?.consentStatus || 'Granted';

  const nodes: EvidenceNode[] = [
    // 1. Organization Entity
    {
      id: 'node-institution',
      label: orgName,
      subtitle: `${city} • ${lead?.entityType || 'Multispecialty Hospital'}`,
      category: 'institution',
      entityType: 'Organization',
      confidence: 'High',
      verificationStatus: 'Verified',
      source: 'State Directorate of Health Services & NABH Public Directory',
      citationRef: registrationId,
      timestamp: '2026-11-20',
      details: '650-bed tertiary care hospital with NABL accredited Molecular Pathology Lab and 14-member Multidisciplinary Tumour Board.',
      weight: 30,
      x: 500,
      y: 280,
      verifiedBy: 'CDSCO Health Portal Registry',
      verifiedAt: '2026-11-20 10:15',
    },

    // 2. Evidence Source (Therapeutic Area)
    {
      id: 'node-therapeutic',
      label: `${therapeuticArea} Specialty`,
      subtitle: 'Primary Clinical Domain Match',
      category: 'therapeutic',
      entityType: 'Evidence Source',
      confidence: 'High',
      verificationStatus: 'Verified',
      source: 'Hospital Clinical Specialties Registry & Medical Council',
      citationRef: 'MCI/KA-SPEC/0942',
      timestamp: '2026-11-21',
      details: 'Active comprehensive cancer care center treating ~3,400 new solid tumour oncology cases annually.',
      weight: 25,
      x: 270,
      y: 150,
      verifiedBy: 'State Health Specialties Council',
      verifiedAt: '2026-11-21 14:00',
    },

    // 3. Document / Product Spec
    {
      id: 'node-product',
      label: productInterest,
      subtitle: 'Target Diagnostic Assay Line',
      category: 'product',
      entityType: 'Document',
      confidence: 'High',
      verificationStatus: 'Verified',
      source: 'Product Demo Request & Technical Whitepaper Download',
      citationRef: 'INQ-REQ-2026-441',
      timestamp: '2026-11-26',
      details: 'Evaluating 52-gene pan-cancer solid tumour NGS panel to replace outsourced reference lab testing.',
      weight: 22,
      x: 730,
      y: 150,
      verifiedBy: 'Commercial Portal Auth',
      verifiedAt: '2026-11-26 09:12',
    },

    // 4. Clinical Trial Document
    {
      id: 'node-clinical-trial',
      label: 'Phase III Solid Tumour Trial',
      subtitle: 'CTRI Registered Site (CTRI/2025/08/04112)',
      category: 'clinical_trial',
      entityType: 'Document',
      confidence: 'High',
      verificationStatus: 'Corroborated',
      source: 'Clinical Trials Registry - India (CTRI / ICMR)',
      citationRef: 'CTRI/2025/08/04112',
      timestamp: '2026-10-15',
      details: 'Investigational study in Non-Small Cell Lung Cancer (NSCLC) biomarker stratification; validates high NGS clinical throughput.',
      weight: 18,
      x: 180,
      y: 320,
    },

    // 5. Regulatory License Document
    {
      id: 'node-license',
      label: 'NABL & CDSCO Form MD-14',
      subtitle: 'Molecular Diagnostic Accreditation',
      category: 'regulatory_license',
      entityType: 'Document',
      confidence: 'High',
      verificationStatus: 'Verified',
      source: 'National Accreditation Board for Testing & Calibration Labs (NABL)',
      citationRef: 'NABL-MC-3042',
      timestamp: '2026-09-10',
      details: 'Valid molecular pathology testing certification through Dec 2027. Qualified clean-room infrastructure in place.',
      weight: 20,
      x: 320,
      y: 460,
      verifiedBy: 'NABL Registry Validator',
      verifiedAt: '2026-09-10 11:30',
    },

    // 6. Procurement / Tender Document
    {
      id: 'node-procurement',
      label: 'Annual Rate Contract RFP',
      subtitle: 'GeM / Institutional Tender Cycle',
      category: 'procurement',
      entityType: 'Document',
      confidence: 'Medium',
      verificationStatus: 'Corroborated',
      source: 'Karnataka State Health Procurement Gazette & Hospital Portal',
      citationRef: 'RFP-DIAG-2026-Q4',
      timestamp: '2026-11-14',
      details: 'Published open EOI for Reagent Rental NGS Sequencer and consumable kits with planned Dec committee decision.',
      weight: 16,
      x: 820,
      y: 320,
    },

    // 7. Contact Entity (Primary Stakeholder)
    {
      id: 'node-stakeholder',
      label: contactName,
      subtitle: contactTitle,
      category: 'stakeholder',
      entityType: 'Contact',
      confidence: 'High',
      verificationStatus: 'Verified',
      source: 'Direct Inbound Inquiry & Verified Institutional Email',
      citationRef: lead?.contactEmail || 'a.deshmukh@abchospital.in',
      timestamp: '2026-11-26',
      details: 'Primary technical evaluation authority. Submitted explicit specifications for variant interpretation pipeline.',
      weight: 15,
      x: 690,
      y: 460,
      verifiedBy: 'Verified Corporate MX Exchange',
      verifiedAt: '2026-11-26 12:45',
    },

    // 8. Evidence Source (Consent Record)
    {
      id: 'node-consent',
      label: `Consent: ${consentStatus}`,
      subtitle: 'UCPMP 2024 §4.2 Opt-In Verified',
      category: 'consent',
      entityType: 'Evidence Source',
      confidence: consentStatus === 'Granted' ? 'High' : 'Low',
      verificationStatus: consentStatus === 'Granted' ? 'Verified' : 'Self-Reported',
      source: 'PharmaLead Central Consent & Governance Ledger',
      citationRef: `CONSENT-${leadId}`,
      timestamp: '2026-11-26',
      details: consentStatus === 'Granted'
        ? 'Verified double opt-in for scientific dossiers, product updates, and clinical demonstrations.'
        : 'Consent status pending or restricted; promotional outreach gated.',
      weight: consentStatus === 'Granted' ? 12 : 2,
      x: 500,
      y: 520,
      verifiedBy: consentStatus === 'Granted' ? 'UCPMP Scientific Gatekeeper' : undefined,
      verifiedAt: consentStatus === 'Granted' ? '2026-11-26 09:30' : undefined,
    },
  ];

  const edges: EvidenceEdge[] = [
    {
      id: 'edge-1',
      source: 'node-institution',
      target: 'node-therapeutic',
      relation: 'Operates Center In',
      strength: 9,
      evidenceType: 'primary',
    },
    {
      id: 'edge-2',
      source: 'node-institution',
      target: 'node-product',
      relation: 'Evaluating Assay Line',
      strength: 9,
      evidenceType: 'primary',
    },
    {
      id: 'edge-3',
      source: 'node-therapeutic',
      target: 'node-clinical-trial',
      relation: 'Protocol Site For',
      strength: 8,
      evidenceType: 'secondary',
    },
    {
      id: 'edge-4',
      source: 'node-institution',
      target: 'node-clinical-trial',
      relation: 'Active CTRI Sponsor / Site',
      strength: 8,
      evidenceType: 'secondary',
    },
    {
      id: 'edge-5',
      source: 'node-institution',
      target: 'node-license',
      relation: 'Accredited Under Scope',
      strength: 10,
      evidenceType: 'primary',
    },
    {
      id: 'edge-6',
      source: 'node-institution',
      target: 'node-procurement',
      relation: 'Budget Allocated via RFP',
      strength: 7,
      evidenceType: 'secondary',
    },
    {
      id: 'edge-7',
      source: 'node-institution',
      target: 'node-stakeholder',
      relation: 'Directed by HOD / Chair',
      strength: 9,
      evidenceType: 'primary',
    },
    {
      id: 'edge-8',
      source: 'node-stakeholder',
      target: 'node-consent',
      relation: 'Signed Scientific Opt-In',
      strength: 10,
      evidenceType: 'primary',
    },
    {
      id: 'edge-9',
      source: 'node-product',
      target: 'node-procurement',
      relation: 'Matched to Tender Specification',
      strength: 8,
      evidenceType: 'inferred',
    },
  ];

  // Conflicting Evidence Data Points
  const conflicts: ConflictingEvidenceItem[] = [
    {
      id: 'conf-1',
      nodeId: 'node-institution',
      field: 'Bed Capacity & Scale Classification',
      discrepancyImpact: 'Affects Annual Commercial Volume Tiering (Tier 1 vs Tier 2)',
      status: 'Unresolved',
      claimA: {
        value: '650 Operational Beds (Tertiary Care Tier 1)',
        source: 'NABH Accreditation Directory & Hospital Official Portal',
        timestamp: '2026-09-15',
        confidence: 'High',
        verified: true,
      },
      claimB: {
        value: '520 Beds (Excludes New Oncology Pavilion Wing)',
        source: 'State Public Health Annual Gazette (2025-2026)',
        timestamp: '2026-03-31',
        confidence: 'Medium',
        verified: false,
      },
    },
    {
      id: 'conf-2',
      nodeId: 'node-procurement',
      field: 'Purchase Committee RFP Submission Deadline',
      discrepancyImpact: 'Determines Urgency Window for Field Demo Presentation',
      status: 'Unresolved',
      claimA: {
        value: 'December 18, 2026 (Expedited Year-End Grant)',
        source: 'Procurement Cell Internal Circulation & Dr. Deshmukh Memo',
        timestamp: '2026-11-26',
        confidence: 'High',
        verified: true,
      },
      claimB: {
        value: 'January 25, 2027 (Standard Q4 Public Health Portal)',
        source: 'GeM State Portal Tender Bulletin #4412',
        timestamp: '2026-11-10',
        confidence: 'Medium',
        verified: false,
      },
    },
  ];

  const verifiedCount = nodes.filter((n) => n.verificationStatus === 'Verified').length;
  const corroboratedCount = nodes.filter((n) => n.verificationStatus === 'Corroborated').length;
  const inferredCount = nodes.filter((n) => n.verificationStatus === 'Inferred' || n.verificationStatus === 'Self-Reported').length;

  return {
    leadId,
    organizationName: orgName,
    qualificationScore: score,
    priority,
    therapeuticArea,
    nodes,
    edges,
    conflicts,
    summary: {
      totalSignals: nodes.length,
      verifiedCount,
      corroboratedCount,
      inferredCount,
      dataCompletenessPct: Math.round(((verifiedCount * 1.0 + corroboratedCount * 0.75) / nodes.length) * 100),
      keyAnchorSignal: `NABL Accredited Molecular Lab + Active CTRI Phase III Site + ₹${lead?.estimatedPotentialINR || 85} L RFP`,
      lastVerifiedAt: '2026-11-29 18:30 IST',
    },
  };
}
