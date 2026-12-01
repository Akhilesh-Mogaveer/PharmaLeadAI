export type UserRole =
  | 'Administrator'
  | 'Sales Manager'
  | 'Sales Representative'
  | 'Business Development Manager';

export type EntityType =
  | 'Multispecialty Hospital'
  | 'Diagnostic Laboratory'
  | 'Specialty Clinic'
  | 'Distributor'
  | 'Research Institution'
  | 'Pharmacy';

export type TherapeuticArea =
  | 'Oncology'
  | 'Cardiology'
  | 'Diagnostics'
  | 'Vaccines'
  | 'Neurology';

export type PriorityLevel = 'Hot' | 'Warm' | 'Cold';

export type LeadStatus =
  | 'New'
  | 'Enriched'
  | 'Duplicate Review'
  | 'Qualified'
  | 'Assigned'
  | 'Converted'
  | 'Disqualified';

export type LeadSource =
  | 'Product Demo Request'
  | 'Medical Congress (APICON / ASCO India)'
  | 'Institutional Tender Portal'
  | 'Distributor Referral'
  | 'Website Technical Inquiry'
  | 'Field Rep Capture'
  | 'CSV Bulk Import';

export type ConsentStatus = 'Granted' | 'Pending Verification' | 'Restricted' | 'Withdrawn';

export type ProvenanceVerificationStatus =
  | 'Verified'
  | 'Pending Verification'
  | 'Needs Human Review';

export interface FieldProvenanceEntry {
  fieldName: string;
  extractedValue: string;
  originalSource: string;
  extractionMethod: string;
  confidence: number; // 0.0 - 1.0
  verificationStatus: ProvenanceVerificationStatus;
  reviewTimestamp?: string | null;
}

export interface ScoreHistoryEntry {
  version: string;
  score: number;
  priority: PriorityLevel;
  confidencePct: number;
  engineLabel: string;
  note: string;
  timestamp: string;
  actor: string;
}

export interface ScoreFactorBreakdown {
  category: 'Organization Fit' | 'Purchase Intent' | 'Engagement' | 'Business Potential' | 'Source & History';
  score: number;
  maxScore: number;
  weightPct: number;
  rationale: string;
  rawInputLabel: string;
  rawInputValue: string;
}

export interface ExplainableScore {
  totalScore: number; // 0-100
  dataCompleteness: number; // 0-100% (Data & Evidence Confidence — separate from score)
  engineLabel?: string;
  summaryExplanation: string;
  factors: ScoreFactorBreakdown[];
  positiveSignals: string[];
  negativeSignals: string[];
  missingInformation: string[];
  calculatedAt: string;
}

export interface Lead {
  id: string;
  organizationId: string;
  organizationName: string;
  registrationId?: string;
  contactName: string;
  contactTitle: string;
  contactEmail: string;
  contactPhone: string;
  department: string;
  entityType: EntityType;
  therapeuticArea: TherapeuticArea;
  productInterest: string;
  city: string;
  state: string;
  territory: string;
  address: string;
  leadSource: LeadSource;
  purchaseIntent: 'High - Immediate Evaluation' | 'Medium - Quarterly Cycle' | 'Exploratory';
  estimatedPotentialINR: number; // in INR Lakhs
  qualificationScore: number;
  scoreDetails: ExplainableScore;
  priority: PriorityLevel;
  assignedRepId: string | null;
  assignedRepName: string | null;
  status: LeadStatus;
  consentStatus: ConsentStatus;
  createdAt: string;
  lastActivity: string;
  notes: string;
  leadCode?: string;
  primaryContactId?: string | null;
  territoryId?: string | null;
  verificationTrustScore?: number | null;
  verificationTier?: string | null;
  conversionProbability?: number | null;
  complianceRiskLevel?: string | null;
  reviewPriorityQueue?: string | null;
  bedCapacityOrScale?: string;
  procurementCycle?: string;
  provenance?: FieldProvenanceEntry[];
  scoreHistory?: ScoreHistoryEntry[];
}
