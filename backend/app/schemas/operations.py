from datetime import datetime
from decimal import Decimal
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field


class ConsentCreateRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    contact_id: str = Field(..., alias="contactId")
    purpose: str
    channel: str
    consent_status: str = Field(..., alias="consentStatus")
    source_method: str = Field(..., alias="sourceMethod")


class ConsentRecordResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

    id: str
    contact_id: str = Field(..., alias="contactId")
    purpose: str
    channel: str
    consent_status: str = Field(..., alias="consentStatus")
    source_method: str = Field(..., alias="sourceMethod")
    recorded_by_id: Optional[str] = Field(default=None, alias="recordedById")
    created_at: Optional[datetime] = Field(default=None, alias="createdAt")
    updated_at: Optional[datetime] = Field(default=None, alias="updatedAt")


class ApprovedContentCreateRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    lead_id: Optional[str] = Field(default=None, alias="leadId")
    content_type: str = Field(default="Email Draft", alias="contentType")
    subject: str
    body: str
    compliance_flags: Dict[str, Any] = Field(default_factory=dict, alias="complianceFlags")


class ApprovedContentReviewRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    status: str = Field(..., description="Approved | Rejected | Blocked")
    body: Optional[str] = None
    review_notes: Optional[str] = Field(default=None, alias="reviewNotes")


class ApprovedContentResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

    id: str
    lead_id: Optional[str] = Field(default=None, alias="leadId")
    content_type: str = Field(..., alias="contentType")
    subject: str
    body: str
    status: str
    compliance_flags: Dict[str, Any] = Field(default_factory=dict, alias="complianceFlags")
    review_notes: Optional[str] = Field(default=None, alias="reviewNotes")
    created_by_id: Optional[str] = Field(default=None, alias="createdById")
    reviewed_by_id: Optional[str] = Field(default=None, alias="reviewedById")
    reviewed_at: Optional[datetime] = Field(default=None, alias="reviewedAt")
    created_at: Optional[datetime] = Field(default=None, alias="createdAt")
    updated_at: Optional[datetime] = Field(default=None, alias="updatedAt")


class PredictionResultCreateRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    opportunity_id: Optional[str] = Field(default=None, alias="opportunityId")
    lead_id: Optional[str] = Field(default=None, alias="leadId")
    model_name: str = Field(..., alias="modelName")
    model_version: str = Field(..., alias="modelVersion")
    prediction_type: str = Field(default="conversion_probability", alias="predictionType")
    prediction_value: Decimal = Field(..., alias="predictionValue")
    confidence: Optional[Decimal] = Field(default=None, ge=0, le=1)
    input_reference: Optional[str] = Field(default=None, alias="inputReference")
    influencing_factors: Dict[str, Any] = Field(default_factory=dict, alias="influencingFactors")
    prediction_status: str = Field(default="demonstration_heuristic", alias="predictionStatus")
    is_demonstration: bool = Field(default=True, alias="isDemonstration")


class PredictionResultResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

    id: str
    opportunity_id: Optional[str] = Field(default=None, alias="opportunityId")
    lead_id: Optional[str] = Field(default=None, alias="leadId")
    model_name: str = Field(..., alias="modelName")
    model_version: str = Field(..., alias="modelVersion")
    prediction_type: str = Field(..., alias="predictionType")
    prediction_value: Decimal = Field(..., alias="predictionValue")
    confidence: Optional[Decimal] = None
    input_reference: Optional[str] = Field(default=None, alias="inputReference")
    influencing_factors: Dict[str, Any] = Field(default_factory=dict, alias="influencingFactors")
    prediction_status: str = Field(..., alias="predictionStatus")
    is_demonstration: bool = Field(..., alias="isDemonstration")
    generated_at: Optional[datetime] = Field(default=None, alias="generatedAt")
    created_at: Optional[datetime] = Field(default=None, alias="createdAt")
    updated_at: Optional[datetime] = Field(default=None, alias="updatedAt")


class LeadConversionForecastRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    lead_id: str = Field(..., alias="leadId")
    features: Dict[str, Any] = Field(default_factory=dict)
    model_version: Optional[str] = Field(default=None, alias="modelVersion")


class LeadConversionForecastResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

    lead_id: str = Field(..., alias="leadId")
    conversion_probability: float = Field(..., ge=0.0, le=1.0, alias="conversionProbability")
    predicted_label: Optional[str] = Field(default=None, alias="predictedLabel")
    confidence: float = Field(..., ge=0.0, le=1.0)
    confidence_interval_95: Optional[List[float]] = Field(default=None, alias="confidenceInterval95")
    prediction_tier: str = Field(..., alias="predictionTier")
    top_drivers: List[Dict[str, Any]] = Field(default_factory=list, alias="topDrivers")
    explanation: Dict[str, Any] = Field(default_factory=dict)
    data_quality_warnings: List[str] = Field(default_factory=list, alias="dataQualityWarnings")
    calibrated: bool = True
    model_name: Optional[str] = Field(default=None, alias="modelName")
    model_version: str = Field(..., alias="modelVersion")
    source_service: Optional[str] = Field(default=None, alias="sourceService")
    input_reference: Optional[str] = Field(default=None, alias="inputReference")
    is_fallback: bool = Field(default=False, alias="isFallback")
    fallback_reason: Optional[str] = Field(default=None, alias="fallbackReason")
    prediction_id: Optional[str] = Field(default=None, alias="predictionId")
    generated_at: Optional[datetime] = Field(default=None, alias="generatedAt")


class FraudRiskScreeningRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    lead_id: str = Field(..., alias="leadId")
    features: Dict[str, Any] = Field(default_factory=dict)


class FraudRiskScreeningResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

    assessment_id: Optional[str] = Field(default=None, alias="assessmentId")
    lead_id: str = Field(..., alias="leadId")
    compliance_risk_level: str = Field(..., alias="complianceRiskLevel")
    ai_overall_risk_level: Optional[str] = Field(default=None, alias="aiOverallRiskLevel")
    anomaly_score: float = Field(..., alias="anomalyScore")
    review_priority_queue: str = Field(..., alias="reviewPriorityQueue")
    ai_review_priority: Optional[str] = Field(default=None, alias="aiReviewPriority")
    flagged_signals: List[str] = Field(default_factory=list, alias="flaggedSignals")
    is_quarantined: bool = Field(default=False, alias="isQuarantined")
    human_investigation_required: bool = Field(default=True, alias="humanInvestigationRequired")
    dimension_scores: Dict[str, Any] = Field(default_factory=dict, alias="dimensionScores")
    mitigating_factors: List[str] = Field(default_factory=list, alias="mitigatingFactors")
    missing_critical_evidence: List[str] = Field(default_factory=list, alias="missingCriticalEvidence")
    contradictory_evidence: List[str] = Field(default_factory=list, alias="contradictoryEvidence")
    recommended_actions: List[str] = Field(default_factory=list, alias="recommendedActions")
    compliance_disclaimer: Optional[str] = Field(default=None, alias="complianceDisclaimer")
    model_version: Optional[str] = Field(default=None, alias="modelVersion")
    source_service: Optional[str] = Field(default=None, alias="sourceService")
    input_reference: Optional[str] = Field(default=None, alias="inputReference")
    is_fallback: bool = Field(default=False, alias="isFallback")
    fallback_reason: Optional[str] = Field(default=None, alias="fallbackReason")
    generated_at: Optional[datetime] = Field(default=None, alias="generatedAt")


class OpportunityRiskFlagCreateRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    opportunity_id: str = Field(..., alias="opportunityId")
    risk_type: str = Field(..., alias="riskType")
    severity: str = "Medium"
    description: str
    source_service: str = Field(default="member3_risk_detector", alias="sourceService")


class OpportunityRiskFlagResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

    id: str
    opportunity_id: str = Field(..., alias="opportunityId")
    risk_type: str = Field(..., alias="riskType")
    severity: str
    description: str
    is_resolved: bool = Field(default=False, alias="isResolved")
    source_service: str = Field(..., alias="sourceService")
    created_at: Optional[datetime] = Field(default=None, alias="createdAt")
    updated_at: Optional[datetime] = Field(default=None, alias="updatedAt")


class ScenarioRunCreateRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    name: str
    scenario_type: str = Field(..., alias="scenarioType")
    parameters: Dict[str, Any] = Field(default_factory=dict)
    results: Dict[str, Any] = Field(default_factory=dict)
    is_demonstration: bool = Field(default=True, alias="isDemonstration")


class ScenarioRunResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

    id: str
    name: str
    scenario_type: str = Field(..., alias="scenarioType")
    parameters: Dict[str, Any] = Field(default_factory=dict)
    results: Dict[str, Any] = Field(default_factory=dict)
    status: str
    is_demonstration: bool = Field(..., alias="isDemonstration")
    created_by_id: Optional[str] = Field(default=None, alias="createdById")
    created_at: Optional[datetime] = Field(default=None, alias="createdAt")
    updated_at: Optional[datetime] = Field(default=None, alias="updatedAt")


class NotificationResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

    id: str
    recipient_user_id: str = Field(..., alias="recipientUserId")
    category: str
    title: str
    message: str
    entity_type: Optional[str] = Field(default=None, alias="entityType")
    entity_id: Optional[str] = Field(default=None, alias="entityId")
    is_read: bool = Field(default=False, alias="isRead")
    read_at: Optional[datetime] = Field(default=None, alias="readAt")
    created_at: Optional[datetime] = Field(default=None, alias="createdAt")
    updated_at: Optional[datetime] = Field(default=None, alias="updatedAt")


class AuditLogResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)

    id: str
    actor_user_id: Optional[str] = Field(default=None, alias="actorUserId")
    actor_email: Optional[str] = Field(default=None, alias="actorEmail")
    actor_role: Optional[str] = Field(default=None, alias="actorRole")
    action: str
    entity_type: str = Field(..., alias="entityType")
    entity_id: str = Field(..., alias="entityId")
    change_metadata: Dict[str, Any] = Field(default_factory=dict, alias="changeMetadata")
    correlation_id: Optional[str] = Field(default=None, alias="correlationId")
    created_at: Optional[datetime] = Field(default=None, alias="createdAt")
    updated_at: Optional[datetime] = Field(default=None, alias="updatedAt")
