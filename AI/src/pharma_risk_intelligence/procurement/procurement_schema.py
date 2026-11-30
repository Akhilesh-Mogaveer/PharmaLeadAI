"""Data contracts and schemas for pharmaceutical procurement anomaly intelligence.

Defines schemas for analyzing volume anomalies, frequency shifts, and legitimate
commercial bulk procurement context.
"""

from __future__ import annotations
import enum
from typing import Dict, List, Any, Optional
from pydantic import BaseModel, Field


class ProcurementAnomalyType(str, enum.Enum):
    """Categorization of procurement behavior anomalies."""
    VOLUME_OUTLIER = "volume_outlier"
    UNUSUAL_FREQUENCY_BURST = "unusual_frequency_burst"
    DISPROPORTIONATE_ORDER_VALUE = "disproportionate_order_value"
    PRODUCT_FACILITY_MISMATCH = "product_facility_mismatch"
    SPECIFICATION_INSTABILITY = "specification_instability"
    ABRUPT_PURCHASE_PATTERN_CHANGE = "abrupt_purchase_pattern_change"


class ProcurementRecord(BaseModel):
    """Structured commercial lead procurement inquiry record."""
    lead_id: str
    organization_name: str
    organization_type: str
    product_category: str
    requested_quantity: int = Field(ge=1)
    estimated_budget_inr: float = Field(ge=0.0)
    purchase_intent: str = "product_inquiry"
    inquiry_type: str = "web_form"
    historical_avg_monthly_quantity: Optional[float] = None
    historical_order_count: int = 0
    declared_intended_use: Optional[str] = None
    is_tender_or_annual_rfp: bool = False
    is_facility_expansion: bool = False


class ProcurementAnomalySignal(BaseModel):
    """Specific detected procurement anomaly signal."""
    anomaly_type: ProcurementAnomalyType
    severity: str  # "LOW", "MEDIUM", "HIGH"
    score: float = Field(ge=0.0, le=1.0)
    description: str
    statistical_details: Dict[str, Any] = Field(default_factory=dict)
    is_mitigated_by_legitimate_context: bool = False
    context_mitigation_reason: Optional[str] = None


class ProcurementRiskReport(BaseModel):
    """Consolidated assessment of procurement anomalies for a commercial lead."""
    lead_id: str
    overall_procurement_anomaly_score: float = Field(ge=0.0, le=100.0)
    anomaly_tier: str  # "NORMAL", "REVIEW_RECOMMENDED", "HIGH_ANOMALY"
    anomalies_detected: List[ProcurementAnomalySignal] = Field(default_factory=list)
    has_legitimate_bulk_context: bool = False
    summary: str
    disclaimer: str = (
        "An unusual procurement pattern is an operational alert for human review, "
        "not proof of unlawful diversion or criminal activity. Account for tenders, seasonal stock, and expansions."
    )
