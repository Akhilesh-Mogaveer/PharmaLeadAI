export type SignalCategory =
  | 'Hospital expansion'
  | 'Diagnostic laboratory expansion'
  | 'Procurement announcements'
  | 'Public tenders'
  | 'New facility announcements'
  | 'Product requirements';

export type SignalUrgency = 'Immediate' | 'Near-term (1-3 months)' | 'Exploratory';

export type SignalVerificationStatus = 'Verified' | 'Unverified' | 'Corroborated';

export interface ObservedData {
  factualExcerpt: string;
  sourceName: string;
  sourceCitationRef?: string;
  sourceUrl?: string;
  filingDate: string;
  documentType: 'State Gazette' | 'Tender Bulletin' | 'NABH Portal' | 'Hospital Press Release' | 'GeM Portal EOI' | 'Clinical Registry';
  declaredScaleOrCapacity?: string;
}

export interface InferredIntent {
  intentScore: number; // 0-100
  urgency: SignalUrgency;
  confidence: 'High' | 'Medium' | 'Low';
  estimatedBudgetINR: number; // In Lakhs
  targetTherapeuticArea: string;
  targetProductCategory: string;
  inferenceRationale: string;
}

export interface IntentSignal {
  id: string;
  organizationName: string;
  city: string;
  state: string;
  category: SignalCategory;
  headline: string;
  summary: string;
  observedDate: string;
  source: string;
  verificationStatus: SignalVerificationStatus;
  verifiedBy?: string;
  verifiedAt?: string;
  dismissed: boolean;
  matchedLeadId?: string | null;
  matchedLeadName?: string | null;
  linkedOpportunityId?: string | null;

  // Clear distinction between observed vs inferred intelligence
  observed: ObservedData;
  inferred: InferredIntent;
}

export interface IntentCategoryStat {
  category: SignalCategory;
  count: number;
  avgIntentScore: number;
  totalEstimatedLakhs: number;
}

export interface IntentLocationStat {
  city: string;
  state: string;
  signalCount: number;
  highIntentCount: number;
  dominantCategory: SignalCategory;
}

export interface IntentTrendPoint {
  period: string;
  observedSignals: number;
  highIntentSignals: number;
  linkedLeadsCount: number;
}

export interface IntentRadarAnalytics {
  totalSignals: number;
  unlinkedCount: number;
  verifiedCount: number;
  surgingCount: number;
  categories: IntentCategoryStat[];
  locations: IntentLocationStat[];
  trendSeries: IntentTrendPoint[];
  lastScannedAt: string;
}

export interface IntentSignalFilterState {
  search: string;
  category: 'All' | SignalCategory;
  location: string;
  urgency: 'All' | SignalUrgency;
  status: 'All' | 'Unlinked' | 'Linked' | 'Verified' | 'Dismissed';
  minIntentScore: number;
}

export interface LinkSignalToLeadRequest {
  leadId: string;
  linkNotes?: string;
}

export interface CreateOppFromSignalRequest {
  leadId?: string;
  estimatedValueLakhs: number;
  productInterest: string;
  assignedRepId?: string;
  initialStageNote?: string;
}
