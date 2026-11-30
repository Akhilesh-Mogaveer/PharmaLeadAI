export type EvidenceCategory =
  | 'institution'
  | 'therapeutic'
  | 'product'
  | 'clinical_trial'
  | 'regulatory_license'
  | 'tender'
  | 'procurement'
  | 'stakeholder'
  | 'consent';

export type EntityClassification = 'Organization' | 'Contact' | 'Document' | 'Evidence Source';

export type ConfidenceLevel = 'High' | 'Medium' | 'Low';

export type VerificationStatus = 'Verified' | 'Corroborated' | 'Self-Reported' | 'Inferred';

export interface EvidenceNode {
  id: string;
  label: string;
  subtitle: string;
  category: EvidenceCategory;
  entityType: EntityClassification;
  confidence: ConfidenceLevel;
  verificationStatus: VerificationStatus;
  source: string;
  citationRef?: string;
  timestamp: string;
  details: string;
  weight: number; // Contribution points to lead qualification (0-30)
  x: number; // Normalized coordinate 0-1000
  y: number; // Normalized coordinate 0-600
  verifiedBy?: string;
  verifiedAt?: string;
  verificationNotes?: string;
}

export interface EvidenceEdge {
  id: string;
  source: string;
  target: string;
  relation: string;
  strength: number; // 1-10 scale
  evidenceType: 'primary' | 'secondary' | 'inferred';
}

export interface ConflictingEvidenceItem {
  id: string;
  nodeId: string;
  field: string;
  discrepancyImpact: string;
  status: 'Unresolved' | 'Resolved';
  resolutionNote?: string;
  claimA: {
    value: string;
    source: string;
    timestamp: string;
    confidence: ConfidenceLevel;
    verified: boolean;
  };
  claimB: {
    value: string;
    source: string;
    timestamp: string;
    confidence: ConfidenceLevel;
    verified: boolean;
  };
}

export interface EvidenceGraphSummary {
  totalSignals: number;
  verifiedCount: number;
  corroboratedCount: number;
  inferredCount: number;
  dataCompletenessPct: number;
  keyAnchorSignal: string;
  lastVerifiedAt: string;
}

export interface EvidenceGraphResponse {
  leadId: string;
  organizationName: string;
  qualificationScore: number;
  priority: 'Hot' | 'Warm' | 'Cold';
  therapeuticArea: string;
  nodes: EvidenceNode[];
  edges: EvidenceEdge[];
  conflicts: ConflictingEvidenceItem[];
  summary: EvidenceGraphSummary;
}

export interface EvidenceFilterState {
  selectedCategories: EvidenceCategory[];
  selectedEntityTypes: EntityClassification[];
  selectedVerificationStatuses: VerificationStatus[];
  minConfidence: 'All' | ConfidenceLevel;
  searchQuery: string;
}

export interface VerifyEvidenceRequest {
  reviewerName: string;
  verificationNote: string;
}

export interface VerifyEvidenceResponse {
  success: boolean;
  nodeId: string;
  updatedStatus: VerificationStatus;
  verifiedBy: string;
  verifiedAt: string;
  notes: string;
}
