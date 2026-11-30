export interface AssignmentWeightConfig {
  therapeuticSpecialization: number; // default 35
  customerSegmentExpertise: number; // default 20
  spareCapacity: number; // default 20
  previousRelationship: number; // default 15
  recentPerformance: number; // default 10
}

export interface LeadScoringWeightConfig {
  organizationFit: number; // default 30
  purchaseIntent: number; // default 30
  engagement: number; // default 15
  businessPotential: number; // default 15
  sourceAndHistory: number; // default 10
}

export interface WhyRepresentativeBreakdown {
  territoryMatch: string;
  therapeuticExpertise: string;
  segmentExpertise: string;
  productExpertise: string;
  availableCapacity: string;
  relationshipHistory: string;
}

export interface RepCandidateEvaluation {
  repId: string;
  repName: string;
  city: string;
  territory: string;
  specialty: string;
  eligible: boolean;
  totalMatchScore: number; // 0-100
  conversionRatePct?: number;
  whyThisRepresentative?: WhyRepresentativeBreakdown;
  breakdown: {
    therapeuticSpecialization: number;
    customerSegmentExpertise: number;
    spareCapacity: number;
    previousRelationship: number;
    recentPerformance: number;
  };
  matchReasons: string[];
  constraintFailures: string[];
  currentLoad: number;
  maxCapacity: number;
}

export interface AssignmentDecisionLog {
  id: string;
  leadId: string;
  organizationName: string;
  recommendedRepName: string;
  finalRepName: string;
  actionType: 'Approved Recommendation' | 'Human Override' | 'Escalated to Manager Queue' | 'Rejected';
  reason: string;
  actor: string;
  timestamp: string;
}
