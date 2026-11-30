"""Data contracts for the PharmaLead AI unified end-to-end demonstration pipeline.

Defines input payloads, stage execution telemetry, provenance records,
and consolidated multi-phase evaluation results.
"""

from __future__ import annotations
import enum
import datetime
from typing import Dict, List, Any, Optional
from pydantic import BaseModel, Field


class PipelineStageStatus(str, enum.Enum):
    """Execution status of a pipeline stage."""
    SUCCESS = "success"
    SKIPPED = "skipped"
    PARTIAL_SUCCESS = "partial_success"
    FAILED = "failed"


class StageExecutionRecord(BaseModel):
    """Telemetry and execution trace for a single pipeline stage."""
    stage_id: str
    stage_name: str
    phase_ref: str
    status: PipelineStageStatus
    duration_ms: float = 0.0
    output_summary: str = ""
    error_message: Optional[str] = None
    data_provenance: str = "internal_pipeline"


class UnifiedPipelineInput(BaseModel):
    """Raw input payload passed to the unified end-to-end demonstration pipeline."""
    lead_id: str
    organization_name: str
    organization_type: str = "Multispecialty Hospital"
    contact_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    registration_id: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    country: str = "India"
    
    # Commercial & procurement metadata
    requested_product: str = "General Formulations"
    requested_quantity: int = 100
    estimated_budget_inr: float = 50000.0
    purchase_intent: str = "immediate_purchase"
    inquiry_type: str = "web_form"
    inquiry_text: Optional[str] = None
    stated_intended_use: Optional[str] = None
    explanation_history: Optional[List[str]] = None
    historical_avg_monthly_quantity: Optional[float] = None
    is_tender_or_annual_rfp: bool = False
    is_facility_expansion: bool = False
    
    # Optional supporting documents & historical DB leads for cross-checks
    supporting_documents: Optional[List[Dict[str, Any]]] = None
    other_leads_in_db: Optional[List[Dict[str, Any]]] = None


class UnifiedPipelineResult(BaseModel):
    """Consolidated end-to-end intelligence result from pipeline execution."""
    lead_id: str
    organization_name: str
    execution_timestamp: str = Field(
        default_factory=lambda: datetime.datetime.now(datetime.timezone.utc).isoformat()
    )
    overall_success: bool = True
    total_duration_ms: float = 0.0
    
    # Stage Telemetry
    stages: Dict[str, StageExecutionRecord] = Field(default_factory=dict)
    
    # Stage 1-4: Lead Intelligence
    normalized_organization: Optional[Dict[str, Any]] = None
    normalized_contact: Optional[Dict[str, Any]] = None
    duplicate_check_summary: Optional[str] = None
    evidence_gaps_count: int = 0
    missing_critical_fields: List[str] = Field(default_factory=list)
    
    # Stage 5: Verification Intelligence
    verification_trust_score: Optional[float] = None
    verification_trust_tier: Optional[str] = None
    verification_conflicts_count: int = 0
    
    # Stage 6: Document Intelligence
    document_extracted_fields: Optional[Dict[str, Any]] = None
    document_extraction_confidence: Optional[float] = None
    
    # Stage 7: NLP & Inquiry Intelligence
    detected_inquiry_intent: Optional[str] = None
    detected_urgency: Optional[str] = None
    extracted_requirements: List[str] = Field(default_factory=list)
    
    # Stage 8: Commercial Lead Qualification
    rule_based_qualification_score: Optional[float] = None
    commercial_priority_tier: Optional[str] = None
    
    # Stage 9: Predictive Machine Learning
    conversion_probability: Optional[float] = None
    predicted_conversion_class: Optional[int] = None
    
    # Stage 10: Pharmaceutical Risk Intelligence
    compliance_risk_level: Optional[str] = None
    review_priority_queue: Optional[str] = None
    dimension_risk_scores: Dict[str, float] = Field(default_factory=dict)
    primary_risk_drivers: List[str] = Field(default_factory=list)
    mitigating_factors: List[str] = Field(default_factory=list)
    
    # Stage 11: Human Review & Decision Support
    human_investigation_required: bool = False
    customer_clarification_questions: List[str] = Field(default_factory=list)
    investigator_checklist: List[str] = Field(default_factory=list)
    recommended_compliance_actions: List[str] = Field(default_factory=list)
    
    # Error tracking
    pipeline_errors: List[str] = Field(default_factory=list)
