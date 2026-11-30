import { PriorityLevel, TherapeuticArea } from './lead';

export type OpportunityStage =
  | 'New'
  | 'Qualified'
  | 'Assigned'
  | 'Contacted'
  | 'Meeting Scheduled'
  | 'Negotiation'
  | 'Won'
  | 'Lost';

export interface OpportunityStageHistory {
  stage: OpportunityStage;
  changedAt: string;
  changedBy: string;
  note?: string;
}

export interface Opportunity {
  id: string;
  leadId: string;
  organizationId: string;
  organizationName: string;
  city: string;
  therapeuticArea: TherapeuticArea;
  productInterest: string;
  estimatedValueLakhs: number; // Illustrative commercial estimate in INR Lakhs
  assignedRepId: string;
  assignedRepName: string;
  leadScore: number;
  priority: PriorityLevel;
  stage: OpportunityStage;
  daysInStage: number;
  lastActivity: string;
  nextFollowUp: string;
  nextActionSummary: string;
  winProbabilityIllustrative: number;
  history: OpportunityStageHistory[];
}
