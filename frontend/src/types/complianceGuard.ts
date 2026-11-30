/**
 * Communication Compliance Guard Type Definitions
 * Strictly covers the 6 required compliance finding categories,
 * approval status, authorized reviewer metadata, and review history.
 */

export type ComplianceFindingCategory =
  | 'Unsupported product claims'
  | 'Inconsistent product information'
  | 'Potentially misleading statements'
  | 'Missing required disclaimers'
  | 'Unapproved promotional wording'
  | 'Missing supporting documents';

export type ComplianceFindingSeverity = 'Critical' | 'Major' | 'Minor' | 'Advisory';

export type DraftApprovalStatus =
  | 'Draft'
  | 'Scanning'
  | 'Blocked - Policy Violations'
  | 'Pending Compliance Review'
  | 'Approved for Transmission'
  | 'Rejected';

export interface ComplianceFinding {
  id: string;
  category: ComplianceFindingCategory;
  severity: ComplianceFindingSeverity;
  problematicText?: string;
  startIndex?: number;
  endIndex?: number;
  explanation: string;
  regulatoryCode: string; // e.g. "UCPMP §4.2", "CDSCO MDR 2017 R.42", "DPDP Act 2023 §6"
  suggestedCorrection?: string;
  status: 'Unresolved' | 'Applied' | 'Dismissed';
  dismissalReason?: string;
}

export interface ReviewHistoryEntry {
  id: string;
  version: number;
  timestamp: string;
  actor: string;
  actorRole: string;
  action: 'Created' | 'Analyzed' | 'Fix Applied' | 'Submitted for Approval' | 'Approved' | 'Rejected';
  findingsCount: number;
  criticalCount: number;
  summary: string;
}

export interface AuthorizedReviewerInfo {
  reviewerName: string;
  reviewerEmail: string;
  reviewerRole: string;
  department: string;
  delegatedAuthority: string; // e.g. "UCPMP Ethics & Commercial Regulatory Committee"
  approvedAt?: string;
  digitalSignatureHash?: string;
}

export interface ApprovedProductSpec {
  id: string;
  name: string;
  therapeuticArea: string;
  approvedIndication: string;
  regulatoryStatus: string; // e.g. "CDSCO Form MD-9 Approved (IVD)", "RUO (Research Use Only)"
  mandatoryDisclaimers: string[];
  approvedClaims: string[];
  prohibitedTerms: string[];
}

export interface CommunicationDraft {
  id: string;
  opportunityId: string;
  organizationName: string;
  productId: string;
  productName: string;
  recipientName: string;
  recipientEmail: string;
  recipientDesignation: string;
  subject: string;
  body: string;
  status: DraftApprovalStatus;
  overallScore: number; // 0-100 (100 = completely clean)
  findings: ComplianceFinding[];
  reviewerInfo?: AuthorizedReviewerInfo;
  reviewerNotes?: string;
  version: number;
  history: ReviewHistoryEntry[];
  lastAnalyzedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AnalyzeCommunicationPayload {
  draftId?: string;
  opportunityId: string;
  productId: string;
  recipient: string;
  subject: string;
  body: string;
}

export interface AnalyzeCommunicationResponse {
  passed: boolean;
  overallRisk: 'Low' | 'Medium' | 'High' | 'Critical';
  complianceScore: number;
  findings: ComplianceFinding[];
  scanSummary: string;
  analyzedAt: string;
  disclaimerNotice: string;
}
