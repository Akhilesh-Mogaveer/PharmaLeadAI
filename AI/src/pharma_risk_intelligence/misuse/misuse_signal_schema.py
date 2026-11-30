"""Data contracts for pharmaceutical misuse-risk and commercial intent signal analysis.

Enforces strictly neutral, non-accusatory terminology and adheres to Responsible AI
safeguards prohibiting inferences based on protected attributes or location alone.
"""

from __future__ import annotations
import enum
from typing import Dict, List, Any, Optional
from pydantic import BaseModel, Field
from ..organization.organization_risk_schema import RiskLevel


class MisuseRiskSignalType(str, enum.Enum):
    """Specific categories of clinical and commercial intent risk signals."""
    STATED_USE_TYPE_CONFLICT = "stated_use_type_conflict"
    UNEXPLAINED_REQUIREMENT_INCONSISTENCY = "unexplained_requirement_inconsistency"
    CONTRADICTORY_SUPPORTING_DOCUMENT = "contradictory_supporting_document"
    REPEATED_CHANGING_EXPLANATIONS = "repeated_changing_explanations"
    UNUSUAL_UNEXPLAINED_REQUEST = "unusual_unexplained_request"
    UNSPECIFIED_CLINICAL_INTENT = "unspecified_clinical_intent"


class MisuseSignal(BaseModel):
    """An individual identified misuse-risk or clinical intent signal."""
    signal_type: MisuseRiskSignalType
    severity: str  # "LOW", "MEDIUM", "HIGH"
    description: str  # Mandatory neutral phrasing (e.g., "Additional verification recommended")
    evidence_source: str
    confidence: float = Field(ge=0.0, le=1.0)
    flagged_terms: List[str] = Field(default_factory=list)


class MisuseRiskProfile(BaseModel):
    """Comprehensive evaluation of pharmaceutical intended use and compliance alignment."""
    lead_id: str
    risk_level: RiskLevel
    risk_signals: List[MisuseSignal] = Field(default_factory=list)
    protected_attribute_audit_passed: bool = True  # Strict Responsible AI invariant
    neutral_clinical_summary: str
    verification_recommendations: List[str] = Field(default_factory=list)
    disclaimer: str = (
        "Risk indicators are decision-support signals, not proof of fraud, criminal activity "
        "or unlawful intent. Final decisions require appropriate human investigation and verification."
    )
