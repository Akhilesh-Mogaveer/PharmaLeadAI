"""Data contracts and schemas for explainable pharmaceutical risk assessment.

Maintains strict separation between commercial opportunity (Phase 2), data trust (Phase 3),
ML conversion probability (Phase 6), and misuse-risk assessment (Phase 8).
"""

from __future__ import annotations
import enum
from typing import Dict, List, Any, Optional
from pydantic import BaseModel, Field
from ..organization.organization_risk_schema import RiskLevel


class ReviewPriority(str, enum.Enum):
    """Urgency priority for human compliance investigation."""
    URGENT_INVESTIGATION = "URGENT_INVESTIGATION"
    STANDARD_VERIFICATION = "STANDARD_VERIFICATION"
    ROUTINE_ONBOARDING = "ROUTINE_ONBOARDING"
    INSUFFICIENT_INFORMATION = "INSUFFICIENT_INFORMATION"


class DimensionRiskScore(BaseModel):
    """Risk evaluation for an individual assessment dimension."""
    dimension_name: str
    risk_score: float = Field(ge=0.0, le=100.0)  # 0 = minimal risk, 100 = critical risk
    risk_tier: str  # "LOW", "MODERATE", "HIGH", "INSUFFICIENT_EVIDENCE"
    identified_signals_count: int
    contradictory_points: List[str] = Field(default_factory=list)
    missing_points: List[str] = Field(default_factory=list)
    dimension_summary: str


class ComprehensiveRiskAssessment(BaseModel):
    """Complete, multi-dimensional risk evaluation for a pharmaceutical lead."""
    assessment_id: str
    lead_id: str
    organization_name: str
    overall_risk_level: RiskLevel
    review_priority: ReviewPriority

    # 6 Distinct Assessment Dimensions
    dimension_scores: Dict[str, DimensionRiskScore]

    # Preserved independent subsystem metrics (Decoupled architecture)
    rule_based_qualification_score: Optional[float] = None     # Phase 2: Commercial Fit [0-100]
    verification_trust_score: Optional[float] = None           # Phase 3: Data Trust [0-100]
    conversion_probability: Optional[float] = None             # Phase 6: ML Conversion Likelihood [0-1]

    # Explainability elements
    primary_risk_drivers: List[str] = Field(default_factory=list)
    mitigating_factors: List[str] = Field(default_factory=list)
    missing_critical_evidence: List[str] = Field(default_factory=list)
    contradictory_evidence: List[str] = Field(default_factory=list)

    # Actionable guidance
    recommended_actions: List[str] = Field(default_factory=list)
    human_investigation_required: bool = True

    # Mandatory legal/compliance disclaimer
    compliance_disclaimer: str = (
        "Risk indicators are decision-support signals, not proof of fraud, criminal activity "
        "or unlawful intent. Final decisions require appropriate human investigation and verification."
    )
