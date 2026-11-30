"""Review priority and investigation action recommender.

Maps dimensional risk scores to prioritized compliance queues:
URGENT_INVESTIGATION, STANDARD_VERIFICATION, ROUTINE_ONBOARDING, or INSUFFICIENT_INFORMATION.
"""

from __future__ import annotations
from typing import Dict, List, Any, Tuple
from .risk_assessment_schema import ReviewPriority, DimensionRiskScore
from ..organization.organization_risk_schema import RiskLevel


class ReviewRecommendationEngine:
    """Computes human review priority and prescribes prioritized verification checklists."""

    def __init__(self) -> None:
        pass

    def determine_priority_and_actions(
        self,
        dimensions: Dict[str, DimensionRiskScore],
    ) -> Tuple[RiskLevel, ReviewPriority, List[str]]:
        """Assess overall risk level and recommend investigation actions."""
        # Isolate substantive fraud/anomaly indicators from evidence completeness
        substantive_dims = {
            k: v for k, v in dimensions.items()
            if k != "evidence_completeness" and v.risk_tier != "INSUFFICIENT_EVIDENCE"
        }
        high_tier_count = sum(1 for d in substantive_dims.values() if d.risk_score >= 60.0 or d.risk_tier in ("HIGH", "HIGH_ANOMALY"))
        mod_tier_count = sum(1 for d in substantive_dims.values() if 35.0 <= d.risk_score < 60.0 or d.risk_tier in ("MODERATE", "REVIEW_RECOMMENDED"))
        insufficient_evidence = (
            dimensions.get("evidence_completeness", DimensionRiskScore(dimension_name="", risk_score=0, risk_tier="", identified_signals_count=0, dimension_summary="")).risk_tier == "INSUFFICIENT_EVIDENCE"
            or any(d.risk_tier == "INSUFFICIENT_EVIDENCE" for d in dimensions.values())
        )

        actions: List[str] = []

        if insufficient_evidence and high_tier_count == 0:
            overall_level = RiskLevel.INSUFFICIENT_EVIDENCE
            priority = ReviewPriority.INSUFFICIENT_INFORMATION
            actions.append("Insufficient documentation on file: issue request for Drug License, operating address proof, and authorized signatory letter.")
            actions.append("Hold quotation release until mandatory regulatory credentials are provided.")
        elif high_tier_count >= 2:
            overall_level = RiskLevel.HIGH
            priority = ReviewPriority.URGENT_INVESTIGATION
            actions.append("Place account on temporary compliance review hold (prevent automated PO processing).")
            actions.append("Assign Senior Compliance Officer to audit physical facility and legal registration validity.")
            actions.append("Request direct video/physical meeting with Chief Medical Officer or verified Procurement Director.")
        elif high_tier_count == 1 or mod_tier_count >= 2:
            overall_level = RiskLevel.MODERATE
            priority = ReviewPriority.STANDARD_VERIFICATION
            actions.append("Account Executive should request clarification on specific conflicting documentation items.")
            actions.append("Verify institutional handling capability for the specific therapeutic category requested.")
        else:
            overall_level = RiskLevel.LOW
            priority = ReviewPriority.ROUTINE_ONBOARDING
            actions.append("Proceed with standard commercial credit terms and standard order processing.")

        return overall_level, priority, actions
