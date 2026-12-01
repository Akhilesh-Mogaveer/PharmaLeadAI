import { UserRole } from './lead';

export interface ApiPaginationMeta {
  total?: number;
  page?: number;
  page_size?: number;
  total_matches?: number;
  unread_count?: number;
  immutable?: boolean;
}

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  meta?: ApiPaginationMeta & Record<string, unknown>;
}

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  is_active: boolean;
  phone?: string | null;
  role: UserRole | null;
  representative_id?: string | null;
}

export interface AuthLoginPayload {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: AuthUser;
}

export interface BackendOrganizationSummary {
  id: string;
  name: string;
  entity_type: string;
  registration_number?: string | null;
  city: string;
  state: string;
  territory_id?: string | null;
  address?: string | null;
  website?: string | null;
  scale_indicator?: string | null;
  existing_relationship: boolean;
  branch_name?: string | null;
  parent_organization_id?: string | null;
  created_at?: string;
}

export interface BackendContactSummary {
  id: string;
  organization_id: string;
  full_name: string;
  job_title?: string | null;
  department?: string | null;
  email: string;
  phone?: string | null;
  consent_status: string;
  preferred_channel: string;
  created_at?: string;
}

export interface BackendLeadRecord {
  id: string;
  lead_code: string;
  organization_id: string;
  primary_contact_id?: string | null;
  territory_id?: string | null;
  assigned_rep_id?: string | null;
  product_id?: string | null;
  entity_type: string;
  therapeutic_area: string;
  product_interest?: string | null;
  lead_source: string;
  city: string;
  purchase_intent: string;
  estimated_potential_lakhs: number | string;
  qualification_score: number;
  priority: 'Hot' | 'Warm' | 'Cold' | string;
  status: string;
  consent_status: string;
  verification_trust_score?: number | null;
  verification_tier?: string | null;
  conversion_probability?: number | null;
  compliance_risk_level?: string | null;
  review_priority_queue?: string | null;
  notes?: string | null;
  is_archived?: boolean;
  created_at?: string;
  updated_at?: string;
  organization?: BackendOrganizationSummary | null;
  primary_contact?: BackendContactSummary | null;
  assigned_rep?: {
    id: string;
    full_name: string;
    employee_code?: string;
    city?: string;
  } | null;
}

export interface LeadVerificationResult {
  lead_id: string;
  verification_trust_score: number;
  verification_tier: 'VERIFIED' | 'UNVERIFIED' | 'SUSPICIOUS' | string;
  verification_factors: string[];
  domain_analysis?: Record<string, unknown>;
  checks?: Record<string, unknown>;
  recommended_actions?: string[];
  is_fallback: boolean;
  fallback_reason?: string | null;
  source_service: string;
  model_version?: string;
  evaluated_at: string;
}

export interface EvidenceGapResult {
  lead_id: string;
  completeness_score?: number;
  completeness_pct?: number;
  missing_fields?: string[];
  recommendations?: string[];
  is_fallback?: boolean;
  source_service?: string;
}

export interface ConversionForecastResult {
  lead_id: string;
  conversion_probability: number;
  predicted_label?: string | null;
  confidence: number;
  confidence_interval_95?: [number, number] | number[] | null;
  prediction_tier: string;
  top_drivers: Array<{
    factor?: string;
    feature?: string;
    weight?: number;
    impact?: number;
    direction?: string;
    detail?: string;
  }>;
  explanation?: Record<string, unknown>;
  data_quality_warnings?: string[];
  calibrated: boolean;
  model_name?: string | null;
  model_version: string;
  source_service?: string | null;
  input_reference?: string | null;
  is_fallback: boolean;
  fallback_reason?: string | null;
  prediction_id?: string | null;
  generated_at?: string | null;
}

export interface LeadRankingItem {
  lead_id: string;
  lead_code?: string;
  organization_name?: string;
  conversion_probability: number;
  expected_value_lakhs?: number;
  priority_score?: number;
  rank: number;
  tier?: string;
  recommended_action?: string;
}

export interface LeadRankingResult {
  ranked_leads: LeadRankingItem[];
  total_evaluated?: number;
  model_name?: string;
  model_version?: string;
  is_fallback?: boolean;
  fallback_reason?: string | null;
  source_service?: string;
  generated_at?: string;
}

export interface FraudRiskScreeningResult {
  assessment_id?: string | null;
  lead_id: string;
  compliance_risk_level: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL' | string;
  ai_overall_risk_level?: string | null;
  anomaly_score: number;
  review_priority_queue: string;
  ai_review_priority?: string | null;
  flagged_signals: string[];
  is_quarantined: boolean;
  human_investigation_required: boolean;
  dimension_scores: Record<string, number>;
  mitigating_factors: string[];
  missing_critical_evidence: string[];
  contradictory_evidence: string[];
  recommended_actions: string[];
  compliance_disclaimer?: string | null;
  model_version: string;
  source_service?: string | null;
  input_reference?: string | null;
  is_fallback: boolean;
  fallback_reason?: string | null;
  generated_at?: string | null;
}

export interface AnalyticsOverviewResult {
  total_leads: number;
  qualified_leads: number;
  high_priority_leads: number;
  pending_assignments: number;
  active_opportunities: number;
  won_opportunities: number;
  pipeline_value_lakhs: number;
  lead_to_opportunity_rate_pct: number;
}

export interface LeadAnalyticsResult {
  by_therapeutic_area: Array<{
    therapeutic_area: string;
    count: number;
    avg_score: number;
  }>;
  by_source: Array<{
    lead_source: string;
    count: number;
  }>;
}

export interface OpportunityStageAnalyticsItem {
  stage: string;
  count: number;
  total_value_lakhs: number;
}

export interface OpportunityIntelligenceResult {
  engine_mode: string;
  ml_model_trained: boolean;
  methodology_notice: string;
  opportunity_assessments: Array<{
    opportunity_id: string;
    opportunity_code: string;
    title: string;
    stage: string;
    estimated_value_lakhs: number;
    risk_level: 'High' | 'Medium' | 'Low';
    supporting_signals: string[];
    data_freshness: string;
    model_type: string;
    recommended_action: string;
  }>;
  high_priority_unassigned_leads: string[];
  overdue_task_count: number;
  generated_at: string;
}

export interface UploadedDocumentRecord {
  id: string;
  original_filename: string;
  stored_filename: string;
  content_type?: string | null;
  extension: string;
  size_bytes: number;
  sha256_hash: string;
  uploaded_by_id?: string | null;
  created_at?: string;
}

export interface RawSubmissionRecord {
  id: string;
  source_channel: string;
  document_id?: string | null;
  raw_payload: Record<string, unknown>;
  extracted_fields: Record<string, unknown>;
  extraction_status: 'Pending Review' | 'Approved' | 'Rejected' | string;
  review_notes?: string | null;
  finalized_lead_id?: string | null;
  created_at?: string;
  provenance_entries?: Array<{
    id?: string;
    field_name: string;
    extracted_value: string;
    source_service: string;
    confidence?: number;
    source_reference?: string | null;
    verified_by_human: boolean;
  }>;
}

export interface InquiryAnalysisResult {
  inquiry_id?: string;
  primary_intent?: string;
  urgency_level?: string;
  detected_products?: string[];
  detected_therapeutic_areas?: string[];
  commercial_signals?: string[];
  buying_stage?: string;
  recommended_next_steps?: string[];
  confidence?: number;
  is_fallback?: boolean;
  fallback_reason?: string | null;
  source_service?: string;
}

export interface SalesDossierResult {
  lead_id: string;
  executive_summary?: string;
  meeting_brief?: Record<string, unknown> | string;
  talking_points?: string[];
  recommended_next_actions?: string[];
  email_draft?: {
    subject: string;
    body: string;
    tone?: string;
  };
  is_fallback?: boolean;
  source_service?: string;
}

export interface AssignmentCandidateApiItem {
  representative_id: string;
  employee_code?: string;
  full_name: string;
  city: string;
  territory: string;
  specialty?: string | null;
  eligible: boolean;
  match_score: number;
  total_match_score: number;
  active_lead_count: number;
  max_capacity: number;
  spare_capacity: number;
  availability_status: string;
  conversion_rate_pct?: number;
  match_reasons: string[];
  constraint_failures: string[];
  why_this_representative: {
    territory_match?: string;
    therapeutic_expertise?: string;
    segment_expertise?: string;
    product_expertise?: string;
    available_capacity?: string;
    relationship_history?: string;
  };
  score_breakdown?: Record<string, number>;
  source_service?: string;
}

export interface AssignmentRecommendResult {
  lead_id: string;
  recommended_representative: AssignmentCandidateApiItem | null;
  ranked_candidates: AssignmentCandidateApiItem[];
  optimization_strategy?: string;
  evaluated_at?: string;
  infeasible?: boolean;
  infeasibility_reason?: string | null;
  incomplete_reasons?: string[];
}

export interface AssignmentApiRecord {
  id: string;
  lead_id: string;
  representative_id: string;
  assignment_status: 'Pending Approval' | 'Approved' | 'Rejected' | 'Superseded' | string;
  match_score: number;
  eligible: boolean;
  is_override: boolean;
  override_reason?: string | null;
  decision_notes?: string | null;
  recommended_by_id?: string | null;
  approved_by_id?: string | null;
  approved_at?: string | null;
  created_at?: string;
}

export interface AssignmentOptimizeResult {
  optimization_status: string;
  solver_used: string;
  ortools_available: boolean;
  is_fallback: boolean;
  fallback_reason?: string | null;
  assigned_count: number;
  unassigned_count: number;
  persisted_recommendations: AssignmentApiRecord[];
  skipped_existing_pending: Array<Record<string, unknown>>;
  assignments: Array<{
    lead_id: string;
    representative_id: string;
    representative_name?: string;
    score?: number;
    explanation?: string;
  }>;
  unassigned: Array<{
    lead_id: string;
    lead_code?: string;
    customer_name?: string;
    reason?: string;
  }>;
  fairness_metrics: {
    jain_fairness_index: number;
    [key: string]: unknown;
  };
  conflicts: Array<Record<string, unknown>>;
  conflict_count: number;
  evaluated_at?: string;
  source_service?: string;
}

export interface AssignmentConflictAuditResult {
  total_conflicts: number;
  has_critical_conflicts: boolean;
  counts_by_severity: Record<string, number>;
  counts_by_type: Record<string, number>;
  conflicts: Array<{
    conflict_type: string;
    severity: string;
    message: string;
    lead_id?: string | null;
    representative_id?: string | null;
    recommended_action?: string;
  }>;
  fairness_metrics: {
    jain_fairness_index: number;
    [key: string]: unknown;
  };
  evaluated_at?: string;
  source_service?: string;
}

export interface ActivityApiRecord {
  id: string;
  lead_id?: string | null;
  opportunity_id?: string | null;
  activity_type: string;
  subject: string;
  notes?: string | null;
  performed_by_id?: string | null;
  occurred_at?: string;
}

export interface AuditLogApiRecord {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  actor_user_id?: string | null;
  actor_email?: string | null;
  actor_role?: string | null;
  metadata?: Record<string, unknown>;
  metadata_json?: Record<string, unknown>;
  correlation_id?: string | null;
  created_at?: string;
}

export interface NotificationApiRecord {
  id: string;
  recipient_user_id: string;
  category: string;
  title: string;
  message: string;
  entity_type?: string | null;
  entity_id?: string | null;
  is_read: boolean;
  read_at?: string | null;
  created_at?: string;
}

export interface MonitoringPerformanceResult {
  model_name: string;
  model_version: string;
  verified_feedback_count: number;
  subjective_feedback_count: number;
  metrics: Record<string, unknown>;
  registry?: Record<string, unknown>;
  warnings?: string[];
  generated_at?: string;
}

export interface DriftReportResult {
  drift_detected: boolean;
  overall_drift_severity?: string;
  feature_drift?: Record<string, unknown>;
  prediction_drift?: Record<string, unknown>;
  alerts?: string[];
  recommendations?: string[];
  sample_size?: number;
  generated_at?: string;
}
