"""Analytical reporting and diagnostic insights over prediction feedback streams.

Analyzes feedback trends, sales rep perceived accuracy, common discrepancy areas,
and domain-specific friction points.
"""

from __future__ import annotations
from typing import Dict, List, Any, Optional
from collections import Counter
from .feedback_schema import FeedbackRecord, FeedbackCategory, FeedbackSummary


class FeedbackAnalyzer:
    """Analyzes feedback patterns across commercial lead predictions."""

    def __init__(self) -> None:
        pass

    def generate_summary(self, records: List[FeedbackRecord]) -> FeedbackSummary:
        """Compute top-level quantitative metrics over ingested feedback records."""
        total = len(records)
        if total == 0:
            return FeedbackSummary(
                total_feedback_records=0,
                verified_ground_truth_count=0,
                subjective_feedback_count=0,
                category_breakdown={},
                source_breakdown={},
                sales_rep_agreement_rate=None,
                reported_discrepancy_count=0,
            )

        cat_counts = Counter(r.feedback_category.value for r in records)
        src_counts = Counter(r.feedback_source.value for r in records)
        ground_truth_count = sum(1 for r in records if r.is_verified_ground_truth)
        subjective_count = total - ground_truth_count

        # Sales rep agreement calculation
        agreed_count = sum(
            1 for r in records
            if r.feedback_category in (FeedbackCategory.PREDICTION_CORRECT, FeedbackCategory.LEAD_CONVERTED)
            or (r.predicted_outcome is not None and r.actual_outcome is not None and r.predicted_outcome == r.actual_outcome)
        )
        discrepancy_count = sum(
            1 for r in records
            if r.feedback_category in (FeedbackCategory.PREDICTION_INCORRECT, FeedbackCategory.SALES_REP_CORRECTION)
            or (r.predicted_outcome is not None and r.actual_outcome is not None and r.predicted_outcome != r.actual_outcome)
        )

        agreement_rate = round(agreed_count / total, 4) if total > 0 else None

        return FeedbackSummary(
            total_feedback_records=total,
            verified_ground_truth_count=ground_truth_count,
            subjective_feedback_count=subjective_count,
            category_breakdown=dict(cat_counts),
            source_breakdown=dict(src_counts),
            sales_rep_agreement_rate=agreement_rate,
            reported_discrepancy_count=discrepancy_count,
        )

    def analyze_discrepancies_by_dimension(
        self,
        records: List[FeedbackRecord],
        dimension: str = "organization_type",
    ) -> Dict[str, Dict[str, Any]]:
        """Slice discrepancy and agreement rates across clinical or geographical segments."""
        dimension_groups: Dict[str, List[FeedbackRecord]] = {}

        for r in records:
            val = getattr(r, dimension, None) or "Unknown"
            dimension_groups.setdefault(str(val), []).append(r)

        results: Dict[str, Dict[str, Any]] = {}
        for dim_val, group in dimension_groups.items():
            tot = len(group)
            discrepancies = sum(
                1 for r in group
                if r.feedback_category in (FeedbackCategory.PREDICTION_INCORRECT, FeedbackCategory.SALES_REP_CORRECTION)
                or (r.predicted_outcome is not None and r.actual_outcome is not None and r.predicted_outcome != r.actual_outcome)
            )
            discrepancy_rate = round(discrepancies / tot, 4) if tot > 0 else 0.0

            results[dim_val] = {
                "total_records": tot,
                "discrepancies": discrepancies,
                "discrepancy_rate": discrepancy_rate,
            }

        return results
