from datetime import datetime
from decimal import Decimal
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field


class QualificationCreateRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    total_score: Optional[int] = Field(default=None, ge=0, le=100, alias="totalScore")
    components: Optional[Dict[str, Any]] = None
    scoring_version: str = Field(default="rule-v1.0", alias="scoringVersion")
    explanation: Optional[str] = None
    data_completeness: Optional[int] = Field(default=None, ge=0, le=100, alias="dataCompleteness")
    source_service: str = Field(default="rule_based_fallback", alias="sourceService")


class QualificationScoreResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

    id: str
    lead_id: str = Field(..., alias="leadId")
    total_score: int = Field(..., alias="totalScore")
    components: Dict[str, Any] = Field(default_factory=dict)
    scoring_version: str = Field(default="rule-v1.0", alias="scoringVersion")
    explanation: str
    input_snapshot: Dict[str, Any] = Field(default_factory=dict, alias="inputSnapshot")
    data_completeness: int = Field(default=80, alias="dataCompleteness")
    source_service: str = Field(default="rule_based_fallback", alias="sourceService")
    is_rule_based: bool = Field(default=True, alias="isRuleBased")
    scored_at: Optional[datetime] = Field(default=None, alias="scoredAt")
    created_at: Optional[datetime] = Field(default=None, alias="createdAt")
    updated_at: Optional[datetime] = Field(default=None, alias="updatedAt")


class AssignmentRecommendRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    lead_id: str = Field(..., alias="leadId")


class WhyRepresentativeBreakdown(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    territory_match: Optional[str] = Field(default=None, alias="territoryMatch")
    therapeutic_expertise: Optional[str] = Field(default=None, alias="therapeuticExpertise")
    segment_expertise: Optional[str] = Field(default=None, alias="segmentExpertise")
    product_expertise: Optional[str] = Field(default=None, alias="productExpertise")
    available_capacity: Optional[str] = Field(default=None, alias="availableCapacity")
    relationship_history: Optional[str] = Field(default=None, alias="relationshipHistory")


class AssignmentRecommendationItem(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

    rep_id: str = Field(..., alias="repId")
    rep_name: str = Field(..., alias="repName")
    city: str
    territory: str
    specialty: Optional[str] = None
    eligible: bool = True
    total_match_score: int = Field(..., ge=0, le=100, alias="totalMatchScore")
    conversion_rate_pct: Optional[Decimal] = Field(default=None, alias="conversionRatePct")
    why_this_representative: Optional[WhyRepresentativeBreakdown] = Field(default=None, alias="whyThisRepresentative")
    breakdown: Dict[str, Any] = Field(default_factory=dict)
    match_reasons: List[str] = Field(default_factory=list, alias="matchReasons")
    constraint_failures: List[str] = Field(default_factory=list, alias="constraintFailures")
    current_load: int = Field(default=0, alias="currentLoad")
    max_capacity: int = Field(default=12, alias="maxCapacity")


class AssignmentRecommendationResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

    lead_id: str = Field(..., alias="leadId")
    recommended_representative: Optional[AssignmentRecommendationItem] = Field(default=None, alias="recommendedRepresentative")
    ranked_candidates: List[AssignmentRecommendationItem] = Field(default_factory=list, alias="rankedCandidates")
    optimization_strategy: str = Field(default="rule_based_or_tools", alias="optimizationStrategy")
    evaluated_at: Optional[datetime] = Field(default=None, alias="evaluatedAt")


class AssignmentCreateRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    lead_id: str = Field(..., alias="leadId")
    representative_id: str = Field(..., alias="representativeId")
    allow_override: bool = Field(default=False, alias="allowOverride")
    override_reason: Optional[str] = Field(default=None, alias="overrideReason")
    auto_approve: bool = Field(default=False, alias="autoApprove")


class AssignmentUpdateRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    override_reason: Optional[str] = Field(default=None, alias="overrideReason")
    assignment_status: Optional[str] = Field(default=None, alias="assignmentStatus")


class AssignmentDecisionRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    lead_id: Optional[str] = Field(default=None, alias="leadId")
    representative_id: Optional[str] = Field(default=None, alias="representativeId")
    action_type: Optional[str] = Field(default="Approved Recommendation", alias="actionType")
    allow_override: bool = Field(default=False, alias="allowOverride")
    override_reason: Optional[str] = Field(default=None, alias="overrideReason")
    auto_approve: bool = Field(default=False, alias="autoApprove")
    reason: Optional[str] = None


class AssignmentResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

    id: str
    lead_id: str = Field(..., alias="leadId")
    representative_id: str = Field(..., alias="representativeId")
    recommended_rep_id: Optional[str] = Field(default=None, alias="recommendedRepId")
    assignment_status: str = Field(..., alias="assignmentStatus")
    eligibility_passed: bool = Field(default=True, alias="eligibilityPassed")
    match_score: int = Field(default=0, alias="matchScore")
    score_breakdown: Dict[str, Any] = Field(default_factory=dict, alias="scoreBreakdown")
    recommendation_reason: str = Field(..., alias="recommendationReason")
    override_reason: Optional[str] = Field(default=None, alias="overrideReason")
    source_service: str = Field(default="assignment_rule_engine_v1", alias="sourceService")
    created_by_id: Optional[str] = Field(default=None, alias="createdById")
    approved_by_id: Optional[str] = Field(default=None, alias="approvedById")
    decided_at: Optional[datetime] = Field(default=None, alias="decidedAt")
    created_at: Optional[datetime] = Field(default=None, alias="createdAt")
    updated_at: Optional[datetime] = Field(default=None, alias="updatedAt")


AssignmentDecisionResponse = AssignmentResponse


class AssignmentReassignRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    new_representative_id: str = Field(..., alias="newRepresentativeId")
    allow_override: bool = Field(default=False, alias="allowOverride")
    override_reason: Optional[str] = Field(default=None, alias="overrideReason")


class OpportunityCreateRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    lead_id: str = Field(..., alias="leadId")
    organization_id: str = Field(..., alias="organizationId")
    assigned_rep_id: Optional[str] = Field(default=None, alias="assignedRepId")
    title: str
    therapeutic_area: str = Field(..., alias="therapeuticArea")
    product_interest: Optional[str] = Field(default=None, alias="productInterest")
    stage: str = "New"
    estimated_value_lakhs: Decimal = Field(default=Decimal("40.00"), ge=0, alias="estimatedValueLakhs")
    expected_close_date: Optional[str] = Field(default=None, alias="expectedCloseDate")
    next_followup_date: Optional[str] = Field(default=None, alias="nextFollowupDate")
    notes: Optional[str] = None


class OpportunityUpdateRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    assigned_rep_id: Optional[str] = Field(default=None, alias="assignedRepId")
    title: Optional[str] = None
    product_interest: Optional[str] = Field(default=None, alias="productInterest")
    estimated_value_lakhs: Optional[Decimal] = Field(default=None, ge=0, alias="estimatedValueLakhs")
    expected_close_date: Optional[str] = Field(default=None, alias="expectedCloseDate")
    next_followup_date: Optional[str] = Field(default=None, alias="nextFollowupDate")
    notes: Optional[str] = None


class OpportunityStageChangeRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    new_stage: str = Field(..., alias="newStage")
    note: Optional[str] = None


class OpportunityResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

    id: str
    opportunity_code: str = Field(..., alias="opportunityCode")
    lead_id: str = Field(..., alias="leadId")
    organization_id: str = Field(..., alias="organizationId")
    assigned_rep_id: Optional[str] = Field(default=None, alias="assignedRepId")
    title: str
    therapeutic_area: str = Field(..., alias="therapeuticArea")
    product_interest: Optional[str] = Field(default=None, alias="productInterest")
    stage: str
    estimated_value_lakhs: Decimal = Field(..., alias="estimatedValueLakhs")
    expected_close_date: Optional[str] = Field(default=None, alias="expectedCloseDate")
    next_followup_date: Optional[str] = Field(default=None, alias="nextFollowupDate")
    notes: Optional[str] = None
    is_archived: bool = Field(default=False, alias="isArchived")
    created_at: Optional[datetime] = Field(default=None, alias="createdAt")
    updated_at: Optional[datetime] = Field(default=None, alias="updatedAt")


class StakeholderCreateRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    opportunity_id: str = Field(..., alias="opportunityId")
    organization_id: str = Field(..., alias="organizationId")
    contact_id: str = Field(..., alias="contactId")
    stakeholder_role: str = Field(..., alias="stakeholderRole")
    influence_level: str = Field(default="High", alias="influenceLevel")
    clinical_priorities: Optional[str] = Field(default=None, alias="clinicalPriorities")
    notes: Optional[str] = None


class StakeholderUpdateRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    stakeholder_role: Optional[str] = Field(default=None, alias="stakeholderRole")
    influence_level: Optional[str] = Field(default=None, alias="influenceLevel")
    clinical_priorities: Optional[str] = Field(default=None, alias="clinicalPriorities")
    notes: Optional[str] = None


class StakeholderResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

    id: str
    opportunity_id: str = Field(..., alias="opportunityId")
    organization_id: str = Field(..., alias="organizationId")
    contact_id: str = Field(..., alias="contactId")
    stakeholder_role: str = Field(..., alias="stakeholderRole")
    influence_level: str = Field(..., alias="influenceLevel")
    clinical_priorities: Optional[str] = Field(default=None, alias="clinicalPriorities")
    notes: Optional[str] = None
    created_at: Optional[datetime] = Field(default=None, alias="createdAt")
    updated_at: Optional[datetime] = Field(default=None, alias="updatedAt")


class ActivityCreateRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    activity_type: str = Field(..., description="Call | Email | Meeting | Demonstration | Follow-up | Note", alias="activityType")
    lead_id: Optional[str] = Field(default=None, alias="leadId")
    opportunity_id: Optional[str] = Field(default=None, alias="opportunityId")
    subject: str
    summary: Optional[str] = None
    outcome: Optional[str] = None


class ActivityResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

    id: str
    lead_id: Optional[str] = Field(default=None, alias="leadId")
    opportunity_id: Optional[str] = Field(default=None, alias="opportunityId")
    activity_type: str = Field(..., alias="activityType")
    subject: str
    summary: Optional[str] = None
    outcome: Optional[str] = None
    performed_by_id: Optional[str] = Field(default=None, alias="performedById")
    created_at: Optional[datetime] = Field(default=None, alias="createdAt")
    updated_at: Optional[datetime] = Field(default=None, alias="updatedAt")


class TaskCreateRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    title: str
    task_type: str = Field(default="Follow-up", alias="taskType")
    priority: str = "Warm"
    due_date: str = Field(..., alias="dueDate")
    lead_id: Optional[str] = Field(default=None, alias="leadId")
    opportunity_id: Optional[str] = Field(default=None, alias="opportunityId")
    assigned_rep_id: Optional[str] = Field(default=None, alias="assignedRepId")
    assigned_user_id: Optional[str] = Field(default=None, alias="assignedUserId")
    notes: Optional[str] = None


class TaskUpdateRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    title: Optional[str] = None
    priority: Optional[str] = None
    status: Optional[str] = None
    due_date: Optional[str] = Field(default=None, alias="dueDate")
    notes: Optional[str] = None


class TaskResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

    id: str
    lead_id: Optional[str] = Field(default=None, alias="leadId")
    opportunity_id: Optional[str] = Field(default=None, alias="opportunityId")
    assigned_rep_id: Optional[str] = Field(default=None, alias="assignedRepId")
    assigned_user_id: Optional[str] = Field(default=None, alias="assignedUserId")
    title: str
    task_type: str = Field(..., alias="taskType")
    priority: str
    status: str
    due_date: Optional[str] = Field(default=None, alias="dueDate")
    notes: Optional[str] = None
    created_at: Optional[datetime] = Field(default=None, alias="createdAt")
    updated_at: Optional[datetime] = Field(default=None, alias="updatedAt")
