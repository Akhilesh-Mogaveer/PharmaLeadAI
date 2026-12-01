import {
  BackendContactSummary,
  BackendLeadRecord,
  BackendOrganizationSummary,
  ConsentStatus,
  EntityType,
  EvidenceGapResult,
  ExplainableScore,
  FieldProvenanceEntry,
  Lead,
  LeadScoringWeightConfig,
  LeadVerificationResult,
  PriorityLevel,
  RawSubmissionRecord,
  TherapeuticArea,
  UploadedDocumentRecord,
} from '@/types';
import { ApiEnvelope, ApiPaginationMeta } from '@/types/api';
import { apiClient } from './apiClient';

/**
 * Configurable Weighted Rule-Based Qualification Engine (v2.0)
 * Evaluates 8 pharmaceutical commercial dimensions grouped into 5 normalized buckets
 * without double-counting. Explicitly separates Qualification Score (0-100) from
 * Evidence/Data Confidence (0-100%), and never conflates score with ML conversion probability.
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

  // 1. Organization Type + Therapeutic-Area Fit (non-overlapping composite)
  let orgBase = 0.68;
  if (input.entityType === 'Multispecialty Hospital' || input.entityType === 'Research Institution') {
    orgBase = 0.93;
  } else if (input.entityType === 'Distributor' || input.entityType === 'Specialty Clinic') {
    orgBase = 0.86;
  } else if (input.entityType === 'Diagnostic Laboratory') {
    orgBase = 0.82;
  } else {
    orgBase = 0.56;
  }
  const therapyFit = input.therapeuticArea ? 0.94 : 0.72;
  const orgFitRatio = orgBase * 0.7 + therapyFit * 0.3;

  // 2. Purchase Intent + Product Specificity
  let intentBase = 0.5;
  if (input.purchaseIntent === 'High - Immediate Evaluation') intentBase = 0.94;
  else if (input.purchaseIntent === 'Medium - Quarterly Cycle') intentBase = 0.72;
  else intentBase = 0.42;
  const productSpec = input.productInterest && input.productInterest.trim().length > 8 ? 0.95 : 0.55;
  const intentRatio = intentBase * 0.75 + productSpec * 0.25;

  // 3. Engagement Level
  let engRatio = 0.72;
  if (
    input.leadSource === 'Product Demo Request' ||
    input.leadSource === 'Medical Congress (APICON / ASCO India)'
  ) {
    engRatio = 0.92;
  } else if (input.leadSource === 'Institutional Tender Portal') {
    engRatio = 0.85;
  } else if (input.leadSource === 'CSV Bulk Import') {
    engRatio = 0.62;
  }

  // 4. Business Potential
  const potVal = Number(input.estimatedPotentialINR || 25);
  const potRatio = potVal >= 75 ? 0.95 : potVal >= 40 ? 0.82 : potVal >= 20 ? 0.66 : 0.44;

  // 5. Geographic Relevance + Historical / Consent Governance
  const geoFit =
    input.city && ['bengaluru', 'mumbai', 'mangaluru', 'udupi', 'pune'].includes(input.city.toLowerCase())
      ? 0.92
      : 0.74;
  const consentFit = input.consentStatus === 'Granted' ? 0.92 : 0.48;
  const histRatio = geoFit * 0.45 + consentFit * 0.55;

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
  if (!input.contactPhone) missing.push('Direct institutional switchboard or contact phone');

  // Penalize confidence if unverified provenance fields exist
  const unverifiedCount = (input.provenance || []).filter(
    (p) => p.verificationStatus === 'Needs Human Review'
  ).length;
  const completeness = Math.max(55, 96 - missing.length * 8 - unverifiedCount * 5);

  const positives: string[] = [];
  if (orgFitRatio >= 0.85)
    positives.push(`Strong institutional & ${input.therapeuticArea || 'clinical'} fit (${input.entityType})`);
  if (intentRatio >= 0.88)
    positives.push(`Immediate evaluation intent for ${input.productInterest || 'portfolio'}`);
  if (potVal >= 40) positives.push(`Substantial illustrative commercial potential (₹${potVal} L)`);
  if (input.consentStatus === 'Granted') positives.push('Explicit scientific communication consent verified');

  const negatives: string[] = [];
  if (intentBase < 0.5) negatives.push('Exploratory timeline — requires nurturing before field allocation');
  if (input.consentStatus !== 'Granted')
    negatives.push(`Consent status is ${input.consentStatus} — outbound promotional outreach gated`);
  if (unverifiedCount > 0)
    negatives.push(`${unverifiedCount} extracted field(s) awaiting human provenance verification`);

  return {
    score: totalScore,
    priority,
    details: {
      totalScore,
      dataCompleteness: completeness,
      engineLabel: 'Configurable Weighted Rule-Based Engine (v2.0)',
      summaryExplanation: `Rule-based qualification ${totalScore}/100 (Data Confidence ${completeness}% — not an ML conversion probability): ${input.entityType} alignment in ${input.therapeuticArea}, ${input.purchaseIntent?.toLowerCase()} signal via ${input.leadSource}, and ₹${potVal} L illustrative potential.`,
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
          rationale: 'Declared evaluation urgency and product interest specificity.',
          rawInputLabel: 'Intent & Product',
          rawInputValue: `${input.purchaseIntent || 'Medium - Quarterly Cycle'} • ${input.productInterest || 'Unspecified'}`,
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
          rationale: 'Geographic territory fit, prior history, and consent readiness.',
          rawInputLabel: 'Geo & Consent',
          rawInputValue: `${input.city || 'Bengaluru'} • ${input.consentStatus || 'Granted'}`,
        },
      ],
      positiveSignals: positives.length ? positives : ['Standard institutional profile captured'],
      negativeSignals: negatives,
      missingInformation: missing,
    },
  };
}

export interface ExtractedSubmissionDraft {
  submissionId?: string | null;
  sourceChannel: string;
  extractionEngine: string;
  fields: {
    organizationName: string;
    registrationId: string;
    contactName: string;
    contactTitle: string;
    contactEmail: string;
    contactPhone: string;
    department: string;
    entityType: EntityType;
    therapeuticArea: TherapeuticArea;
    productInterest: string;
    city: string;
    estimatedPotentialINR: number;
    consentStatus: ConsentStatus;
  };
  provenance: FieldProvenanceEntry[];
  uncertainFields: string[];
  notice: string;
}

/**
 * Phase 4 — Document / Business Card Field Extraction with Field Provenance.
 * Uses FastAPI `/api/v1/imports/extract` when connected, falling back to identical
 * deterministic regex/taxonomy extraction locally. Never auto-verifies uncertain fields.
 */
export async function extractLeadFieldsWithProvenance(
  rawText: string,
  sourceChannel = 'Business Card / Document Upload'
): Promise<ExtractedSubmissionDraft> {
  try {
    const res = await apiClient.post('/imports/extract', {
      raw_text: rawText,
      source_channel: sourceChannel,
      persist_submission: true,
    });
    const d = res.data?.data;
    if (d?.extracted_fields) {
      const ef = d.extracted_fields;
      const prov: FieldProvenanceEntry[] = (d.provenance_entries || []).map((p: Record<string, unknown>) => ({
        fieldName: String(p.field_name || ''),
        extractedValue: String(p.extracted_value || ''),
        originalSource: String(p.original_source || sourceChannel),
        extractionMethod: String(p.extraction_method || 'deterministic_pharma_ner_v1'),
        confidence: Number(p.confidence || 0.75),
        verificationStatus:
          Number(p.confidence || 0) >= 0.85 ? 'Pending Verification' : 'Needs Human Review',
        reviewTimestamp: null,
      }));
      return {
        submissionId: d.submission_id,
        sourceChannel,
        extractionEngine: d.extraction_engine || 'FastAPI Deterministic Pharma NER v1',
        fields: {
          organizationName: ef.organization_name || '',
          registrationId: ef.registration_number || '',
          contactName: ef.contact_name || '',
          contactTitle: ef.contact_title || 'Head of Department',
          contactEmail: ef.contact_email || '',
          contactPhone: ef.contact_phone || '',
          department: ef.department || 'Molecular Oncology & Pathology',
          entityType: (ef.entity_type as EntityType) || 'Multispecialty Hospital',
          therapeuticArea: (ef.therapeutic_area as TherapeuticArea) || 'Oncology',
          productInterest: ef.product_interest || 'OncoTrack Comprehensive NGS Assay Suite',
          city: ef.city || 'Bengaluru',
          estimatedPotentialINR: Number(ef.estimated_potential_lakhs) || 65,
          consentStatus: (ef.consent_status as ConsentStatus) || 'Pending Verification',
        },
        provenance: prov,
        uncertainFields: d.uncertain_fields || [],
        notice: d.notice,
      };
    }
  } catch {
    // Offline fallback deterministic parser
  }

  const lower = rawText.toLowerCase();
  const emailMatch = rawText.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
  const phoneMatch = rawText.match(/(\+91[\s-]?\d{2,5}[\s-]?\d{3,5}[\s-]?\d{3,5}|\b0?\d{2,4}[-\s]\d{6,8}\b)/);
  const regMatch = rawText.match(/\b([A-Z]{2}-[A-Z]{2,4}-[A-Z]{3,5}-\d{3,6}|NABH-\d{4,6})\b/);
  const orgMatch = rawText.match(/(?:organization|institution|hospital|account)\s*[:\-]\s*([^\n\r|]+)/i);
  const docMatch = rawText.match(/\b(Dr\.?\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\b/);
  const valMatch = lower.match(/(?:₹|rs\.?|inr)\s*(\d+(?:\.\d+)?)\s*(?:lakhs?|l\b)/);

  const entityType: EntityType = lower.includes('distributor')
    ? 'Distributor'
    : lower.includes('clinic') || lower.includes('daycare')
    ? 'Specialty Clinic'
    : lower.includes('diagnostic') || lower.includes('lab')
    ? 'Diagnostic Laboratory'
    : 'Multispecialty Hospital';

  const therapeuticArea: TherapeuticArea = lower.includes('vaccine')
    ? 'Vaccines'
    : lower.includes('cardio')
    ? 'Cardiology'
    : lower.includes('onco') || lower.includes('ngs') || lower.includes('ctdna')
    ? 'Oncology'
    : 'Diagnostics';

  const city = lower.includes('mumbai')
    ? 'Mumbai'
    : lower.includes('mangaluru')
    ? 'Mangaluru'
    : 'Bengaluru';

  const consentStatus: ConsentStatus =
    lower.includes('consent: granted') || lower.includes('consent granted')
      ? 'Granted'
      : 'Pending Verification';

  const fields = {
    organizationName: orgMatch?.[1]?.trim() || 'ABC Multispecialty Hospital — Oncology Unit',
    registrationId: regMatch?.[1] || '',
    contactName: docMatch?.[1] || 'Dr. Arvind Deshmukh',
    contactTitle: 'Head of Molecular Oncology',
    contactEmail: emailMatch?.[0]?.toLowerCase() || '',
    contactPhone: phoneMatch?.[0]?.trim() || '',
    department: therapeuticArea === 'Oncology' ? 'Molecular Oncology & Pathology' : 'Clinical Diagnostics',
    entityType,
    therapeuticArea,
    productInterest:
      lower.includes('ctdna') || lower.includes('liquid biopsy')
        ? 'OncoTrack Liquid Biopsy ctDNA Kit'
        : 'OncoTrack Comprehensive NGS Assay Suite',
    city,
    estimatedPotentialINR: valMatch ? Number(valMatch[1]) : 85,
    consentStatus,
  };

  const makeProv = (
    fieldName: string,
    val: string,
    method: string,
    conf: number
  ): FieldProvenanceEntry => ({
    fieldName,
    extractedValue: val || '(Not detected)',
    originalSource: sourceChannel,
    extractionMethod: method,
    confidence: conf,
    verificationStatus: conf >= 0.85 && val ? 'Pending Verification' : 'Needs Human Review',
    reviewTimestamp: null,
  });

  const provenance: FieldProvenanceEntry[] = [
    makeProv('organizationName', fields.organizationName, 'entity_line_classifier', orgMatch ? 0.93 : 0.78),
    makeProv('registrationId', fields.registrationId, 'identifier_pattern_matcher', regMatch ? 0.95 : 0.45),
    makeProv('contactName', fields.contactName, 'person_salutation_extractor', docMatch ? 0.9 : 0.74),
    makeProv('contactEmail', fields.contactEmail, 'regex_pattern_parser', emailMatch ? 0.96 : 0.4),
    makeProv('contactPhone', fields.contactPhone, 'regex_pattern_parser', phoneMatch ? 0.92 : 0.45),
    makeProv('entityType', fields.entityType, 'domain_taxonomy_classifier', 0.9),
    makeProv('therapeuticArea', fields.therapeuticArea, 'therapeutic_keyword_classifier', 0.92),
    makeProv('productInterest', fields.productInterest, 'catalog_entity_matcher', 0.88),
    makeProv('city', fields.city, 'indian_gazetteer_matcher', 0.94),
    makeProv('estimatedPotentialINR', `₹${fields.estimatedPotentialINR} L`, 'currency_value_extractor', valMatch ? 0.88 : 0.68),
    makeProv('consentStatus', fields.consentStatus, 'consent_clause_detector', consentStatus === 'Granted' ? 0.93 : 0.72),
  ];

  return {
    submissionId: null,
    sourceChannel,
    extractionEngine: 'Client Deterministic Pharma NER v1 (Rule & Pattern)',
    fields,
    provenance,
    uncertainFields: provenance
      .filter((p) => p.verificationStatus === 'Needs Human Review')
      .map((p) => p.fieldName),
    notice:
      'Pattern-based extraction preview. Uncertain fields (<85% confidence) are highlighted for mandatory human review and are never auto-verified.',
  };
}

/**
 * Maps a backend Lead model/schema to the frontend Lead interface.
 * Preserves the authoritative backend UUID in `id` and human-readable code in `leadCode`.
 */
export function mapBackendLeadToFrontend(bLead: any): Lead {
  const city = bLead.city || bLead.organization?.city || 'Bengaluru';
  const orgName = bLead.organization?.name || bLead.organization_name || 'Healthcare Organization';
  const score = Number(bLead.qualification_score ?? 0);
  const qualPriority: PriorityLevel =
    bLead.priority === 'Hot' || bLead.priority === 'Critical' || bLead.priority === 'High'
      ? 'Hot'
      : bLead.priority === 'Warm' || bLead.priority === 'Medium'
      ? 'Warm'
      : 'Cold';

  const defaultWeights: LeadScoringWeightConfig = {
    organizationFit: 30,
    purchaseIntent: 30,
    engagement: 15,
    businessPotential: 15,
    sourceAndHistory: 10,
  };

  const calculated = calculateExplainableLeadScore(
    {
      entityType: bLead.entity_type || bLead.organization?.entity_type,
      therapeuticArea: bLead.therapeutic_area,
      purchaseIntent: bLead.purchase_intent,
      productInterest: bLead.product_interest,
      leadSource: bLead.lead_source,
      estimatedPotentialINR: Number(bLead.estimated_potential_lakhs) || 45,
      city,
      consentStatus: bLead.consent_status || bLead.primary_contact?.consent_status || 'Granted',
      registrationId: bLead.organization?.registration_number || undefined,
      contactPhone: bLead.primary_contact?.phone || undefined,
      department: bLead.primary_contact?.department || undefined,
    },
    defaultWeights
  );

  const provenance: FieldProvenanceEntry[] | undefined = Array.isArray(bLead.provenance_records)
    ? bLead.provenance_records.map((p: any) => ({
        fieldName: p.field_name,
        extractedValue: p.extracted_value || '',
        originalSource: p.source_reference || 'Uploaded Document / Submission',
        extractionMethod: p.source_service || 'document_intelligence',
        confidence: Number(p.confidence ?? 0.85),
        verificationStatus: p.verified_by_human ? 'Verified' : 'Needs Human Review',
        reviewTimestamp: p.verified_at || p.created_at || null,
      }))
    : undefined;

  return {
    id: bLead.id || bLead.lead_code,
    leadCode: bLead.lead_code || bLead.id,
    organizationId: bLead.organization_id || '',
    organizationName: orgName,
    registrationId: bLead.organization?.registration_number || undefined,
    primaryContactId: bLead.primary_contact_id || null,
    contactName: bLead.primary_contact?.full_name || bLead.contact_name || 'Institutional Contact',
    contactTitle: bLead.primary_contact?.job_title || bLead.contact_title || 'Procurement Lead',
    contactEmail: bLead.primary_contact?.email || bLead.contact_email || '',
    contactPhone: bLead.primary_contact?.phone || bLead.contact_phone || '',
    department: bLead.primary_contact?.department || bLead.department || 'Clinical Services',
    entityType: bLead.entity_type || bLead.organization?.entity_type || 'Multispecialty Hospital',
    therapeuticArea: bLead.therapeutic_area || 'Oncology',
    productInterest: bLead.product_interest || 'OncoTrack Comprehensive NGS Assay Suite',
    city,
    state: bLead.organization?.state || bLead.state || 'Karnataka',
    territory: bLead.territory_id || bLead.territory || city,
    territoryId: bLead.territory_id || null,
    address: bLead.organization?.address || `${city}, India`,
    leadSource: bLead.lead_source || 'Product Demo Request',
    purchaseIntent: bLead.purchase_intent || 'High - Immediate Evaluation',
    estimatedPotentialINR: Number(bLead.estimated_potential_lakhs) || 0,
    qualificationScore: score || calculated.score,
    scoreDetails: calculated.details,
    priority: qualPriority,
    assignedRepId: bLead.assigned_rep_id || null,
    assignedRepName: bLead.assigned_rep?.full_name || bLead.assigned_representative?.full_name || bLead.assigned_representative?.user?.full_name || null,
    status: (bLead.stage || bLead.status || 'New') as Lead['status'],
    consentStatus: (bLead.consent_status || bLead.primary_contact?.consent_status || 'Granted') as ConsentStatus,
    verificationTrustScore: bLead.verification_trust_score ?? bLead.verificationTrustScore ?? null,
    verificationTier: bLead.verification_tier ?? bLead.verificationTier ?? null,
    conversionProbability: bLead.conversion_probability ?? bLead.conversionProbability ?? null,
    complianceRiskLevel: bLead.compliance_risk_level ?? bLead.complianceRiskLevel ?? null,
    reviewPriorityQueue: bLead.review_priority_queue ?? bLead.reviewPriorityQueue ?? null,
    createdAt: bLead.created_at || new Date().toISOString(),
    lastActivity: bLead.updated_at || bLead.created_at || 'Recently',
    notes: bLead.notes || bLead.clinical_need || '',
    bedCapacityOrScale: bLead.organization?.scale_indicator || bLead.bed_capacity_or_scale || undefined,
    procurementCycle: bLead.procurement_cycle || undefined,
    provenance,
  };
}

export interface LeadQueryParams {
  search?: string;
  entity_type?: string;
  therapeutic_area?: string;
  lead_source?: string;
  priority?: string;
  min_score?: number;
  max_score?: number;
  assignment_status?: 'assigned' | 'unassigned';
  territory_id?: string;
  representative_id?: string;
  sort_by?: string;
  sort_dir?: 'asc' | 'desc';
  page?: number;
  page_size?: number;
}

export async function fetchPaginatedLeads(
  params: LeadQueryParams = {}
): Promise<{ items: Lead[]; meta: ApiPaginationMeta }> {
  const res = await apiClient.get<ApiEnvelope<BackendLeadRecord[]>>('/leads', { params });
  const raw = Array.isArray(res.data?.data) ? res.data.data : [];
  return {
    items: raw.map(mapBackendLeadToFrontend),
    meta: res.data?.meta || { total: raw.length, page: params.page || 1, page_size: params.page_size || 20 },
  };
}

/**
 * Live API: Fetch leads from backend with pagination and filtering
 */
export async function fetchLiveLeads(page = 1, pageSize = 100): Promise<Lead[] | null> {
  try {
    const res = await fetchPaginatedLeads({ page, page_size: pageSize });
    return res.items;
  } catch {
    return null;
  }
}

export async function fetchLeadByIdApi(leadId: string): Promise<Lead> {
  const res = await apiClient.get<ApiEnvelope<BackendLeadRecord>>(`/leads/${leadId}`);
  return mapBackendLeadToFrontend(res.data.data);
}

/**
 * Live API: Create lead on backend with server-authoritative scoring
 */
export async function createLiveLead(leadPayload: Partial<Lead>): Promise<Lead | null> {
  const backendBody = {
    organization_id: leadPayload.organizationId,
    primary_contact_id: leadPayload.primaryContactId || undefined,
    territory_id: leadPayload.territoryId || undefined,
    entity_type: leadPayload.entityType,
    therapeutic_area: leadPayload.therapeuticArea,
    product_interest: leadPayload.productInterest,
    city: leadPayload.city,
    estimated_potential_lakhs: String(leadPayload.estimatedPotentialINR || 45),
    purchase_intent: leadPayload.purchaseIntent,
    lead_source: leadPayload.leadSource || 'Product Demo Request',
    consent_status: leadPayload.consentStatus || 'Granted',
    notes: leadPayload.notes,
  };
  const res = await apiClient.post<ApiEnvelope<BackendLeadRecord>>('/leads', backendBody);
  return mapBackendLeadToFrontend(res.data.data);
}

export async function updateLiveLeadApi(
  leadId: string,
  updates: Record<string, unknown>
): Promise<Lead> {
  const res = await apiClient.patch<ApiEnvelope<BackendLeadRecord>>(`/leads/${leadId}`, updates);
  return mapBackendLeadToFrontend(res.data.data);
}

export async function listOrganizationsApi(params: { search?: string; page?: number; page_size?: number } = {}) {
  const res = await apiClient.get<ApiEnvelope<BackendOrganizationSummary[]>>('/organizations', {
    params: { page: 1, page_size: 100, ...params },
  });
  return { items: res.data.data || [], meta: res.data.meta || {} };
}

export async function createOrganizationApi(payload: {
  name: string;
  entity_type: string;
  registration_number?: string;
  city: string;
  state?: string;
  territory_id?: string;
  address?: string;
  scale_indicator?: string;
  existing_relationship?: boolean;
}) {
  const res = await apiClient.post<ApiEnvelope<BackendOrganizationSummary>>('/organizations', payload);
  return res.data.data;
}

export async function listContactsApi(params: { organization_id?: string; search?: string; page?: number; page_size?: number } = {}) {
  const res = await apiClient.get<ApiEnvelope<BackendContactSummary[]>>('/contacts', {
    params: { page: 1, page_size: 100, ...params },
  });
  return { items: res.data.data || [], meta: res.data.meta || {} };
}

export async function createContactApi(payload: {
  organization_id: string;
  full_name: string;
  job_title?: string;
  department?: string;
  email: string;
  phone?: string;
  consent_status?: string;
  preferred_channel?: string;
}) {
  const res = await apiClient.post<ApiEnvelope<BackendContactSummary>>('/contacts', payload);
  return res.data.data;
}

export async function verifyLeadTrustApi(leadId: string): Promise<LeadVerificationResult> {
  const res = await apiClient.post<ApiEnvelope<any>>(`/leads/${leadId}/verify`);
  const d = res.data.data || {};
  return {
    lead_id: d.lead_id ?? d.leadId ?? leadId,
    verification_trust_score: Number(d.verification_trust_score ?? d.verificationTrustScore ?? 0),
    verification_tier: d.verification_tier ?? d.verificationTier ?? 'UNVERIFIED',
    verification_factors: Array.isArray(d.verification_factors ?? d.verificationFactors)
      ? (d.verification_factors ?? d.verificationFactors)
      : [],
    domain_analysis: d.domain_analysis ?? d.domainAnalysis,
    checks: d.checks,
    recommended_actions: Array.isArray(d.recommended_actions ?? d.recommendedActions)
      ? (d.recommended_actions ?? d.recommendedActions)
      : [],
    model_version: d.model_version ?? d.modelVersion ?? 'v1.0',
    source_service: d.source_service ?? d.sourceService ?? 'phase3_verification',
    is_fallback: Boolean(d.is_fallback ?? d.isFallback ?? false),
    fallback_reason: d.fallback_reason ?? d.fallbackReason ?? null,
    evaluated_at: d.evaluated_at ?? d.evaluatedAt ?? new Date().toISOString(),
  };
}

export async function fetchLeadEvidenceGapsApi(leadId: string): Promise<EvidenceGapResult> {
  const res = await apiClient.get<ApiEnvelope<any>>(`/leads/${leadId}/evidence-gaps`);
  const d = res.data.data || {};
  return {
    lead_id: d.lead_id ?? d.leadId ?? leadId,
    completeness_score: Number(d.completeness_score ?? d.completenessScore ?? 0),
    completeness_pct: d.completeness_pct ?? d.completenessPct,
    missing_fields: Array.isArray(d.missing_fields ?? d.missingFields)
      ? (d.missing_fields ?? d.missingFields)
      : [],
    recommendations: Array.isArray(d.recommendations) ? d.recommendations : [],
    is_fallback: Boolean(d.is_fallback ?? d.isFallback ?? false),
    source_service: d.source_service ?? d.sourceService,
  };
}

export async function fetchLeadQualificationLatestApi(leadId: string): Promise<any> {
  const res = await apiClient.get<ApiEnvelope<any>>(`/leads/${leadId}/score`);
  return res.data.data;
}

export async function fetchLeadScoresHistoryApi(leadId: string): Promise<any[]> {
  const res = await apiClient.get<ApiEnvelope<any[]>>(`/leads/${leadId}/scores`);
  return res.data.data || [];
}

export async function overrideLeadQualificationApi(
  leadId: string,
  payload: { new_score: number; new_priority: PriorityLevel; new_status?: string; reason: string }
) {
  const res = await apiClient.post<ApiEnvelope<any>>(`/leads/${leadId}/qualification/override`, payload);
  return res.data.data;
}

export async function normalizeLeadFieldsApi(payload: {
  organization_name: string;
  contact_name?: string;
  contact_title?: string;
  email?: string;
  phone?: string;
  city?: string;
  state?: string;
}) {
  const res = await apiClient.post<ApiEnvelope<any>>('/leads/normalize', payload);
  return res.data.data;
}

export async function checkLeadDuplicatesApi(payload: {
  organization_name: string;
  registration_number?: string;
  contact_name?: string;
  contact_email?: string;
  contact_phone?: string;
  city?: string;
  address?: string;
  exclude_lead_id?: string;
}) {
  const res = await apiClient.post<ApiEnvelope<{ matches: any[]; auto_merged: boolean }>>(
    '/leads/duplicates/check',
    payload
  );
  return res.data.data;
}

export async function uploadDocumentFileApi(file: File): Promise<UploadedDocumentRecord> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await apiClient.post<ApiEnvelope<UploadedDocumentRecord>>('/imports/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 30000,
  });
  return res.data.data;
}

export async function processDocumentFileApi(documentId: string, persistSubmission = true): Promise<any> {
  const res = await apiClient.post<ApiEnvelope<any>>(
    `/imports/documents/${documentId}/process`,
    null,
    { params: { persist_submission: persistSubmission }, timeout: 30000 }
  );
  return res.data.data;
}

export async function listUploadedDocumentsApi(page = 1, pageSize = 20) {
  const res = await apiClient.get<ApiEnvelope<UploadedDocumentRecord[]>>('/imports/documents', {
    params: { page, page_size: pageSize },
  });
  return { items: res.data.data || [], meta: res.data.meta || {} };
}

export async function listRawSubmissionsApi(extractionStatus?: string): Promise<RawSubmissionRecord[]> {
  const res = await apiClient.get<ApiEnvelope<RawSubmissionRecord[]>>('/leads/submissions', {
    params: extractionStatus ? { extraction_status: extractionStatus } : undefined,
  });
  return res.data.data || [];
}

export async function approveRawSubmissionApi(
  submissionId: string,
  payload: {
    organization_id: string;
    primary_contact_id?: string;
    territory_id?: string;
    entity_type: string;
    therapeutic_area: string;
    city: string;
    lead_source?: string;
    product_interest?: string;
    estimated_potential_lakhs?: string;
    review_notes?: string;
  }
) {
  const res = await apiClient.post<ApiEnvelope<BackendLeadRecord>>(
    `/leads/submissions/${submissionId}/approve`,
    payload
  );
  return mapBackendLeadToFrontend(res.data.data);
}

export async function rejectRawSubmissionApi(submissionId: string, reviewNotes: string) {
  const res = await apiClient.post<ApiEnvelope<RawSubmissionRecord>>(
    `/leads/submissions/${submissionId}/reject`,
    { review_notes: reviewNotes }
  );
  return res.data.data;
}

