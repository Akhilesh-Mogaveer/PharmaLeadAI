import { ConsentStatus, PriorityLevel } from './lead';

export type TaskStatus = 'Upcoming' | 'Overdue' | 'Completed';
export type TaskType = 'Follow-up Call' | 'Product Demo' | 'Formulary Submission' | 'Contract Review' | 'Distributor Check-in' | 'Compliance Verification';

export interface FollowUpTask {
  id: string;
  title: string;
  type: TaskType;
  leadId: string;
  organizationName: string;
  assignedRepId: string;
  assignedRepName: string;
  priority: PriorityLevel;
  dueDate: string;
  status: TaskStatus;
  notes: string;
  completedAt?: string;
}

export interface DuplicateCandidateGroup {
  id: string;
  similarityPct: number;
  status: 'Pending Review' | 'Merged' | 'Kept Separate' | 'False Positive' | 'Deferred';
  primaryLeadId: string;
  candidateLeadId: string;
  matchingFields: string[];
  conflictingFields: {
    field: string;
    primaryValue: string;
    candidateValue: string;
  }[];
  detectedReason: string;
  detectedAt: string;
  resolvedBy?: string;
  resolvedAt?: string;
}

export interface ActivityEvent {
  id: string;
  leadId?: string;
  organizationName: string;
  category: 'Capture' | 'Enrichment' | 'Scoring' | 'Duplicate' | 'Assignment' | 'Opportunity' | 'Compliance' | 'Copilot';
  title: string;
  description: string;
  actor: string;
  timestamp: string;
}

export interface ConsentRecord {
  id: string;
  leadId: string;
  contactName: string;
  contactEmail: string;
  organizationName: string;
  purpose: 'Scientific & Product Updates' | 'Commercial Proposal & Pricing' | 'Event & CME Invitations' | 'Distributor Partnership';
  channel: 'Email & Portal' | 'Email Only' | 'Phone & In-Person' | 'Restricted - Inbound Only';
  status: ConsentStatus;
  capturedAt: string;
  sourceMethod: string;
  withdrawalTimestamp?: string;
  history: {
    action: string;
    timestamp: string;
    actor: string;
  }[];
}

export interface FlaggedAIDraft {
  id: string;
  leadId: string;
  organizationName: string;
  recipient: string;
  subject: string;
  draftBody: string;
  flaggedPhrase: string;
  violationCategory: 'Off-Label / Unverified Clinical Claim' | 'Missing Consent Verification' | 'Unauthorized Pricing Commitment' | 'Comparative Superlative Claim';
  ruleReference: string;
  severity: 'Critical' | 'Warning';
  status: 'Blocked - Pending Review' | 'Remediated & Approved' | 'Rejected';
  createdBy: string;
  createdAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNote?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  actorRole: string;
  module: 'Lead Intelligence' | 'Duplicate Resolution' | 'Assignment Center' | 'Compliance Gate' | 'Administration' | 'Opportunity Pipeline' | 'Capture & Import';
  action: string;
  targetId: string;
  details: string;
  ipMasked: string;
}

export interface ImportBatchRecord {
  id: string;
  fileName: string;
  importedAt: string;
  importedBy: string;
  totalRows: number;
  importedCount: number;
  duplicateWarnings: number;
  validationErrors: number;
  status: 'Completed' | 'Completed with Warnings';
}

export interface ProductCatalogueItem {
  id: string;
  code: string;
  name: string;
  therapeuticArea: string;
  category: 'Molecular Assay' | 'Specialty Therapeutics' | 'Point-of-Care Diagnostics' | 'Cold-Chain Biologics' | 'Cardio-Metabolic Device';
  targetSegments: string[];
  regulatoryClass: string;
  active: boolean;
}
