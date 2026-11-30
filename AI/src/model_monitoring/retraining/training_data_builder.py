"""Training dataset construction and curation engine for controlled model retraining.

Collects verified ground-truth records, filters unverified observations, enforces
minimum dataset volume, and validates class balance before retraining authorization.
"""

from __future__ import annotations
import pandas as pd
from typing import Dict, List, Any, Optional, Tuple
from pydantic import BaseModel, Field
from ..feedback.feedback_schema import FeedbackRecord
from ...predictive_ml.data.dataset_validator import DatasetValidator, TARGET_COLUMN


class RetrainingEligibilityReport(BaseModel):
    """Detailed audit of dataset sufficiency and readiness for model retraining."""
    is_eligible: bool
    total_candidate_records: int
    verified_records_count: int
    unverified_excluded_count: int
    duplicate_records_excluded: int
    positive_class_count: int
    negative_class_count: int
    positive_class_ratio: float
    gating_reasons: List[str] = Field(default_factory=list)
    recommendation: str


class TrainingDataBuilder:
    """Builds and filters retrain datasets from verified historical feedback records."""

    MIN_RETRAIN_SAMPLES = 100
    MIN_CLASS_RATIO = 0.15  # At least 15% minority class to prevent class imbalance collapse

    def __init__(
        self,
        min_samples: int = MIN_RETRAIN_SAMPLES,
        min_class_ratio: float = MIN_CLASS_RATIO,
    ) -> None:
        self.min_samples = min_samples
        self.min_class_ratio = min_class_ratio
        self.dataset_validator = DatasetValidator()

    def audit_eligibility(
        self,
        feedback_records: List[FeedbackRecord],
    ) -> RetrainingEligibilityReport:
        """Check whether available feedback constitutes sufficient, verified ground truth for retraining."""
        gating_reasons: List[str] = []

        # 1. Filter strictly for verified ground truth with actual conversion outcome
        verified_records = [
            r for r in feedback_records
            if r.is_verified_ground_truth
            and r.actual_outcome is not None
            and "conversion" in r.model_name.lower()
        ]
        unverified_count = len(feedback_records) - len(verified_records)

        # 2. Deduplicate by lead_id (retain latest verified outcome)
        unique_by_lead: Dict[str, FeedbackRecord] = {}
        dup_count = 0
        for r in verified_records:
            if r.lead_id in unique_by_lead:
                dup_count += 1
            unique_by_lead[r.lead_id] = r  # Overwrite with latest

        deduped = list(unique_by_lead.values())
        n_deduped = len(deduped)

        # 3. Minimum volume check
        if n_deduped < self.min_samples:
            gating_reasons.append(
                f"Insufficient verified sample volume: {n_deduped} verified leads available, "
                f"below minimum safety threshold of {self.min_samples}."
            )

        # 4. Class balance check
        pos_count = sum(1 for r in deduped if int(r.actual_outcome) == 1)
        neg_count = sum(1 for r in deduped if int(r.actual_outcome) == 0)
        pos_ratio = round(pos_count / n_deduped, 4) if n_deduped > 0 else 0.0

        if n_deduped > 0 and (pos_ratio < self.min_class_ratio or pos_ratio > (1.0 - self.min_class_ratio)):
            gating_reasons.append(
                f"Severe class imbalance: positive class ratio is {pos_ratio:.1%} "
                f"(expected within [{self.min_class_ratio:.1%}, {1.0 - self.min_class_ratio:.1%}])."
            )

        is_eligible = len(gating_reasons) == 0
        if is_eligible:
            rec = "Dataset meets volume, provenance, and balance gates. Authorization granted to proceed to candidate training."
        else:
            rec = (
                "Production retraining cannot yet be justified. "
                "Accumulate additional verified ERP billing / CRM conversion records before initiating model retraining."
            )

        return RetrainingEligibilityReport(
            is_eligible=is_eligible,
            total_candidate_records=len(feedback_records),
            verified_records_count=len(verified_records),
            unverified_excluded_count=unverified_count,
            duplicate_records_excluded=dup_count,
            positive_class_count=pos_count,
            negative_class_count=neg_count,
            positive_class_ratio=pos_ratio,
            gating_reasons=gating_reasons,
            recommendation=rec,
        )

    def build_training_dataframe(
        self,
        base_df: pd.DataFrame,
        feedback_records: List[FeedbackRecord],
    ) -> Tuple[Optional[pd.DataFrame], RetrainingEligibilityReport]:
        """Merge verified feedback outcomes with baseline feature records to formulate retrain dataset."""
        report = self.audit_eligibility(feedback_records)
        if not report.is_eligible:
            return None, report

        # Extract verified outcomes mapping
        verified_map = {
            r.lead_id: int(r.actual_outcome)
            for r in feedback_records
            if r.is_verified_ground_truth and r.actual_outcome is not None
        }

        # Update target in matching base rows
        updated_df = base_df.copy()
        matched_mask = updated_df["lead_id"].isin(verified_map)
        updated_df.loc[matched_mask, TARGET_COLUMN] = updated_df.loc[matched_mask, "lead_id"].map(verified_map)

        return updated_df, report
