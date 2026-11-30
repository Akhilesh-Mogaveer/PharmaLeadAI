"""Structured schemas for model prediction feedback in PharmaLead AI.

Defines schemas for capturing sales representative corrections, CRM ground truth
conversions, and automated follow-up telemetry without conflating subjective
opinions with verified commercial outcomes.
"""

from __future__ import annotations
import datetime
import enum
from typing import Dict, Any, Optional, List
from pydantic import BaseModel, Field


class FeedbackCategory(str, enum.Enum):
    """Categorization of commercial lead prediction feedback."""
    PREDICTION_CORRECT = "prediction_correct"
    PREDICTION_INCORRECT = "prediction_incorrect"
    LEAD_CONVERTED = "lead_converted"
    LEAD_DID_NOT_CONVERT = "lead_did_not_convert"
    POSITIVE_FOLLOWUP_RESPONSE = "positive_followup_response"
    NEGATIVE_FOLLOWUP_RESPONSE = "negative_followup_response"
    NO_RESPONSE = "no_response"
    SALES_REP_CORRECTION = "sales_rep_correction"


class FeedbackSource(str, enum.Enum):
    """Origin channel of prediction feedback."""
    SALES_REP = "sales_rep"
    CRM_WEBHOOK = "crm_webhook"
    AUDIT_REVIEW = "audit_review"
    ERP_BILLING_FEED = "erp_billing_feed"
    AUTOMATED_TELEMETRY = "automated_telemetry"


class TargetModelType(str, enum.Enum):
    """PharmaLead AI predictive models monitored."""
    CONVERSION_MODEL = "conversion_model"
    FOLLOWUP_MODEL = "followup_model"
    LEAD_RANKER = "lead_ranker"


class FeedbackRecord(BaseModel):
    """Individual record of feedback associated with a historical model prediction."""
    feedback_id: str
    prediction_id: str
    lead_id: str
    model_name: str = "conversion_model"
    model_version: str = "v1.0.0"
    feedback_category: FeedbackCategory
    actual_outcome: Optional[Any] = None  # 1/0 for conversion, or class str for followup
    predicted_outcome: Optional[Any] = None
    predicted_probability: Optional[float] = None
    feedback_timestamp: str = Field(
        default_factory=lambda: datetime.datetime.now(datetime.timezone.utc).isoformat()
    )
    correction_explanation: Optional[str] = None
    feedback_source: FeedbackSource = FeedbackSource.SALES_REP
    is_verified_ground_truth: bool = False
    organization_type: Optional[str] = None
    product_category: Optional[str] = None
    provenance_metadata: Dict[str, Any] = Field(default_factory=dict)


class FeedbackSummary(BaseModel):
    """Aggregated analytical summary of feedback across a monitoring window."""
    total_feedback_records: int
    verified_ground_truth_count: int
    subjective_feedback_count: int
    category_breakdown: Dict[str, int]
    source_breakdown: Dict[str, int]
    sales_rep_agreement_rate: Optional[float] = None
    reported_discrepancy_count: int = 0
