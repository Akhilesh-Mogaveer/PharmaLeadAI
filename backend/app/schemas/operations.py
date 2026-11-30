from decimal import Decimal
from typing import Any, Dict, Optional
from pydantic import BaseModel, Field


class ConsentCreateRequest(BaseModel):
    contact_id: str
    purpose: str
    channel: str
    consent_status: str
    source_method: str


class ApprovedContentCreateRequest(BaseModel):
    lead_id: Optional[str] = None
    content_type: str = "Email Draft"
    subject: str
    body: str
    compliance_flags: Dict[str, Any] = Field(default_factory=dict)


class ApprovedContentReviewRequest(BaseModel):
    status: str = Field(..., description="Approved | Rejected | Blocked")
    body: Optional[str] = None
    review_notes: Optional[str] = None


class PredictionResultCreateRequest(BaseModel):
    opportunity_id: Optional[str] = None
    lead_id: Optional[str] = None
    model_name: str
    model_version: str
    prediction_type: str = "conversion_probability"
    prediction_value: Decimal
    confidence: Optional[Decimal] = Field(default=None, ge=0, le=1)
    input_reference: Optional[str] = None
    influencing_factors: Dict[str, Any] = Field(default_factory=dict)
    prediction_status: str = "demonstration_heuristic"
    is_demonstration: bool = True


class OpportunityRiskFlagCreateRequest(BaseModel):
    opportunity_id: str
    risk_type: str
    severity: str = "Medium"
    description: str
    source_service: str = "member3_risk_detector"


class ScenarioRunCreateRequest(BaseModel):
    name: str
    scenario_type: str
    parameters: Dict[str, Any] = Field(default_factory=dict)
    results: Dict[str, Any] = Field(default_factory=dict)
    is_demonstration: bool = True
