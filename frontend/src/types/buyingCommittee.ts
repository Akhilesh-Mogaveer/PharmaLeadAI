/**
 * Buying Committee Intelligence Type Definitions
 * Strictly partitions confirmed verifiable facts from heuristic/model-inferred commercial intelligence.
 */

export type StakeholderRole =
  | 'Decision maker'
  | 'Procurement'
  | 'Technical evaluator'
  | 'Finance'
  | 'Clinical/lab evaluator'
  | 'Internal champion'
  | 'Other';

export type StakeholderVerificationStatus = 'Verified' | 'Pending Verification' | 'Disputed';

export type StakeholderInfluence = 'High' | 'Medium' | 'Low';

export type StakeholderStance =
  | 'Internal Champion'
  | 'Supporter'
  | 'Neutral'
  | 'Skeptic'
  | 'Blocker';

export type RelationshipType =
  | 'Reports To'
  | 'Influences'
  | 'Advises'
  | 'Collaborates With'
  | 'Blocks / Counterweighs';

export type InteractionType =
  | 'Clinical Demo'
  | 'Formulary Presentation'
  | 'Commercial Negotiation'
  | 'Procurement Review'
  | 'Informal 1:1'
  | 'Email Exchange';

export type InteractionOutcome =
  | 'Positive'
  | 'Neutral'
  | 'Action Needed'
  | 'Objection Raised';

/**
 * Confirmed verifiable facts sourced directly from registry, hospital org charts, or official communication.
 */
export interface ConfirmedStakeholderFacts {
  name: string;
  designation: string;
  organization: string;
  department: string;
  officialEmail?: string;
  contactNumber?: string;
  sourceRegistry: string; // e.g. "NABH Quality Portal", "NMC Registry", "Hospital Board Minutes"
  verifiedAt?: string;
  verifiedBy?: string;
}

/**
 * Inferred behavioral & commercial intelligence derived from touchpoints, committee modeling, and sales copilot.
 */
export interface InferredStakeholderIntelligence {
  influenceLevel: StakeholderInfluence;
  predictedStance: StakeholderStance;
  decisionPowerScore: number; // 0-100
  stanceRationale: string;
  keyConcerns: string[];
  buyingPriorities: string[];
}

export interface Stakeholder {
  id: string;
  opportunityId: string;
  role: StakeholderRole;
  verificationStatus: StakeholderVerificationStatus;
  confirmed: ConfirmedStakeholderFacts;
  inferred: InferredStakeholderIntelligence;
  lastInteractionDate?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StakeholderRelationship {
  id: string;
  fromStakeholderId: string;
  toStakeholderId: string;
  type: RelationshipType;
  strength: 'Strong' | 'Moderate' | 'Indirect';
  notes?: string;
}

export interface StakeholderInteraction {
  id: string;
  opportunityId: string;
  stakeholderId: string;
  stakeholderName: string;
  type: InteractionType;
  date: string;
  recordedBy: string;
  notes: string;
  outcome: InteractionOutcome;
  nextStep?: string;
}

export interface CommitteeCoverage {
  totalRequiredRoles: number;
  identifiedRoles: StakeholderRole[];
  missingRoles: StakeholderRole[];
  coveragePercentage: number;
  verifiedStakeholdersCount: number;
  pendingVerificationCount: number;
  riskLevel: 'Low' | 'Medium' | 'High' | 'Critical';
  summaryText: string;
}

export interface CommitteeRecommendation {
  id: string;
  type: 'Missing Role' | 'Unverified Key Member' | 'Blocker Mitigation' | 'Next Action';
  severity: 'High' | 'Medium' | 'Low';
  targetRole?: StakeholderRole;
  title: string;
  rationale: string;
  suggestedAction: string;
}

export interface BuyingCommitteeData {
  opportunityId: string;
  organizationName: string;
  coverage: CommitteeCoverage;
  stakeholders: Stakeholder[];
  relationships: StakeholderRelationship[];
  recommendations: CommitteeRecommendation[];
  interactions: StakeholderInteraction[];
  lastUpdated: string;
}

export interface AddStakeholderPayload {
  role: StakeholderRole;
  name: string;
  designation: string;
  department: string;
  organization: string;
  officialEmail?: string;
  contactNumber?: string;
  sourceRegistry?: string;
  verificationStatus?: StakeholderVerificationStatus;
  influenceLevel?: StakeholderInfluence;
  predictedStance?: StakeholderStance;
  stanceRationale?: string;
}

export interface EditStakeholderPayload {
  role?: StakeholderRole;
  name?: string;
  designation?: string;
  department?: string;
  officialEmail?: string;
  contactNumber?: string;
  verificationStatus?: StakeholderVerificationStatus;
  influenceLevel?: StakeholderInfluence;
  predictedStance?: StakeholderStance;
  stanceRationale?: string;
}

export interface RecordInteractionPayload {
  stakeholderId: string;
  type: InteractionType;
  date: string;
  notes: string;
  outcome: InteractionOutcome;
  nextStep?: string;
}
