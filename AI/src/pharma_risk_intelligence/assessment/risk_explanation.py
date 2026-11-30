"""Explainability synthesis for pharmaceutical risk and misuse assessments.

Generates human-interpretable risk driver summaries, separates missing facts from
contradictory facts, and highlights operational mitigating factors.
"""

from __future__ import annotations
from typing import Dict, List, Any, Tuple
from .risk_assessment_schema import DimensionRiskScore


class RiskExplanationGenerator:
    """Generates explainable narrative summaries and transparent factor breakdowns."""

    def __init__(self) -> None:
        pass

    def synthesize_explanation(
        self,
        dimensions: Dict[str, DimensionRiskScore],
        has_legitimate_bulk_context: bool = False,
    ) -> Tuple[List[str], List[str], List[str], List[str]]:
        """Extract primary drivers, mitigating factors, missing evidence, and contradictions."""
        primary_drivers: List[str] = []
        mitigating_factors: List[str] = []
        missing_evidence: List[str] = []
        contradictory_evidence: List[str] = []

        # 1. Identify primary drivers from elevated dimensions
        for dim_key, dim in dimensions.items():
            if dim.risk_score >= 60.0 or dim.risk_tier in ("HIGH", "HIGH_ANOMALY"):
                primary_drivers.append(f"{dim.dimension_name}: {dim.dimension_summary}")
            if dim.contradictory_points:
                contradictory_evidence.extend(dim.contradictory_points)
            if dim.missing_points:
                missing_evidence.extend(dim.missing_points)

        # 2. Mitigating factors
        if has_legitimate_bulk_context:
            mitigating_factors.append(
                "Documented institutional procurement context: Tender/RFP participation or verified hospital expansion."
            )

        if dimensions.get("organization_consistency", DimensionRiskScore(dimension_name="", risk_score=0, risk_tier="", identified_signals_count=0, dimension_summary="")).risk_score < 30.0:
            mitigating_factors.append("Institutional identity and business address align with physical facility location.")

        if dimensions.get("contact_identity_consistency", DimensionRiskScore(dimension_name="", risk_score=0, risk_tier="", identified_signals_count=0, dimension_summary="")).risk_score < 30.0:
            mitigating_factors.append("Contact coordinates are exclusive to this registered account.")

        return primary_drivers, mitigating_factors, list(set(missing_evidence)), list(set(contradictory_evidence))
