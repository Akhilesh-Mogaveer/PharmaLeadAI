"""Model B: Predictive Lead Prioritization and Commercial Opportunity Ranking.

Combines statistical conversion likelihood, expected institutional contract value,
and sales velocity to rank commercial accounts while keeping Phase 2 rule scores distinct.
"""

from __future__ import annotations
import numpy as np
import pandas as pd
from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field

from .conversion_model import ConversionPredictionResult


class RankedLeadItem(BaseModel):
    """Prioritized commercial lead record with explainable ranking metrics."""
    lead_id: str
    rank: int = Field(ge=1)
    predictive_opportunity_score: float = Field(ge=0.0, le=100.0)
    ml_conversion_probability: float = Field(ge=0.0, le=1.0)
    rule_based_qualification_score: float = Field(ge=0.0, le=100.0)
    expected_commercial_value_inr: float = Field(ge=0.0)
    rank_tier: str  # "Tier 1: Strategic Account", "Tier 2: Core Priority", "Tier 3: Standard Pipeline", "Tier 4: Long-Term Nurture"
    ranking_justification: str


class LeadRanker:
    """Ranks leads by commercial opportunity without conflating ML probability with rule scores."""

    def __init__(self) -> None:
        pass

    def rank_leads(
        self,
        features_df: pd.DataFrame,
        predictions: List[ConversionPredictionResult],
    ) -> List[RankedLeadItem]:
        """Rank leads based on expected commercial return and conversion probability."""
        if len(features_df) != len(predictions):
            raise ValueError(f"Length mismatch: {len(features_df)} feature rows vs {len(predictions)} predictions.")

        scored_items: List[Dict[str, Any]] = []

        for (_, row), pred in zip(features_df.iterrows(), predictions):
            l_id = pred.lead_id
            p_conv = pred.conversion_probability
            rule_score = float(row.get("qualification_score", 50.0))
            budget = float(row.get("budget_inr", 350000.0))
            eng = float(row.get("engagement_score", 50.0))
            velocity = float(row.get("interaction_velocity", 0.20))

            # Expected Commercial Value = Probability * Deal Budget
            expected_val = p_conv * budget

            # Predictive Opportunity Score [0, 100]
            # Blends statistical conversion probability (40%), log normalized expected deal size (35%),
            # and engagement velocity (25%)
            budget_norm = min(100.0, (np.log1p(budget) / 16.0) * 100.0)
            opp_score = (
                (p_conv * 100.0) * 0.40
                + budget_norm * 0.35
                + eng * 0.25
            )
            opp_score = round(float(np.clip(opp_score, 5.0, 99.5)), 1)

            # Categorical tier
            if opp_score >= 80.0:
                tier = "Tier 1: Strategic Account"
            elif opp_score >= 60.0:
                tier = "Tier 2: Core Priority"
            elif opp_score >= 40.0:
                tier = "Tier 3: Standard Pipeline"
            else:
                tier = "Tier 4: Long-Term Nurture"

            # Explain difference from Phase 2 rule-based score
            diff = opp_score - rule_score
            if abs(diff) < 5.0:
                justification = f"Statistical ML conversion probability ({p_conv:.1%}) aligns with rule-based qualification ({rule_score:.1f})."
            elif diff > 0:
                justification = (
                    f"ML model upgraded priority (Score: {opp_score:.1f} vs Rule: {rule_score:.1f}) "
                    f"due to high expected contract value (INR {expected_val:,.0f}) and strong statistical conversion probability ({p_conv:.1%})."
                )
            else:
                justification = (
                    f"ML model conservatively tempered priority (Score: {opp_score:.1f} vs Rule: {rule_score:.1f}) "
                    f"due to low historical conversion likelihood ({p_conv:.1%}) despite high rule-based qualification."
                )

            scored_items.append({
                "lead_id": l_id,
                "opp_score": opp_score,
                "p_conv": p_conv,
                "rule_score": rule_score,
                "expected_val": expected_val,
                "tier": tier,
                "justification": justification,
            })

        # Sort descending by opportunity score
        scored_items.sort(key=lambda x: x["opp_score"], reverse=True)

        ranked_results: List[RankedLeadItem] = []
        for idx, item in enumerate(scored_items):
            ranked_results.append(
                RankedLeadItem(
                    lead_id=item["lead_id"],
                    rank=idx + 1,
                    predictive_opportunity_score=item["opp_score"],
                    ml_conversion_probability=item["p_conv"],
                    rule_based_qualification_score=item["rule_score"],
                    expected_commercial_value_inr=round(item["expected_val"], 2),
                    rank_tier=item["tier"],
                    ranking_justification=item["justification"],
                )
            )

        return ranked_results
