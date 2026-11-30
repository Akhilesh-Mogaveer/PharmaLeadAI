from decimal import Decimal
from typing import Any, Dict, Optional
from pydantic import BaseModel, Field


class QualificationCreateRequest(BaseModel):
    total_score: Optional[int] = Field(default=None, ge=0, le=100)
    components: Optional[Dict[str, Any]] = None
    scoring_version: str = "rule-v1.0"
    explanation: Optional[str] = None
    data_completeness: Optional[int] = Field(default=None, ge=0, le=100)
    source_service: str = "rule_based_fallback"


class AssignmentRecommendRequest(BaseModel):
    lead_id: str


class AssignmentCreateRequest(BaseModel):
    lead_id: str
    representative_id: str
    allow_override: bool = False
    override_reason: Optional[str] = None
    auto_approve: bool = False


class AssignmentUpdateRequest(BaseModel):
    override_reason: Optional[str] = None
    assignment_status: Optional[str] = None


class AssignmentDecisionRequest(BaseModel):
    reason: Optional[str] = None


class AssignmentReassignRequest(BaseModel):
    new_representative_id: str
    allow_override: bool = False
    override_reason: Optional[str] = None


class OpportunityCreateRequest(BaseModel):
    lead_id: str
    organization_id: str
    assigned_rep_id: Optional[str] = None
    title: str
    therapeutic_area: str
    product_interest: Optional[str] = None
    stage: str = "New"
    estimated_value_lakhs: Decimal = Field(default=Decimal("40.00"), ge=0)
    expected_close_date: Optional[str] = None
    next_followup_date: Optional[str] = None
    notes: Optional[str] = None


class OpportunityUpdateRequest(BaseModel):
    assigned_rep_id: Optional[str] = None
    title: Optional[str] = None
    product_interest: Optional[str] = None
    estimated_value_lakhs: Optional[Decimal] = Field(default=None, ge=0)
    expected_close_date: Optional[str] = None
    next_followup_date: Optional[str] = None
    notes: Optional[str] = None


class OpportunityStageChangeRequest(BaseModel):
    new_stage: str
    note: Optional[str] = None


class StakeholderCreateRequest(BaseModel):
    opportunity_id: str
    organization_id: str
    contact_id: str
    stakeholder_role: str
    influence_level: str = "High"
    notes: Optional[str] = None


class StakeholderUpdateRequest(BaseModel):
    stakeholder_role: Optional[str] = None
    influence_level: Optional[str] = None
    notes: Optional[str] = None


class ActivityCreateRequest(BaseModel):
    activity_type: str = Field(..., description="Call | Email | Meeting | Demonstration | Follow-up | Note")
    lead_id: Optional[str] = None
    opportunity_id: Optional[str] = None
    subject: str
    summary: Optional[str] = None
    outcome: Optional[str] = None


class TaskCreateRequest(BaseModel):
    title: str
    task_type: str = "Follow-up"
    priority: str = "Warm"
    due_date: str
    lead_id: Optional[str] = None
    opportunity_id: Optional[str] = None
    assigned_rep_id: Optional[str] = None
    assigned_user_id: Optional[str] = None
    notes: Optional[str] = None


class TaskUpdateRequest(BaseModel):
    title: Optional[str] = None
    priority: Optional[str] = None
    status: Optional[str] = None
    due_date: Optional[str] = None
    notes: Optional[str] = None
