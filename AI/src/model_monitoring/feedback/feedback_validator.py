"""Validation rules and integrity checks for prediction feedback in PharmaLead AI.

Ensures that subjective sales opinions are not conflated with verified ground truth,
unobserved outcomes are not presumed negative, and duplicates are strictly rejected.
"""

from __future__ import annotations
from typing import Dict, List, Set, Tuple, Optional
from pydantic import BaseModel, Field
from .feedback_schema import FeedbackRecord, FeedbackCategory, FeedbackSource


class FeedbackValidationResult(BaseModel):
    """Validation report for an ingested feedback record."""
    is_valid: bool
    is_eligible_for_evaluation: bool  # Strictly requires verified objective ground truth
    errors: List[str] = Field(default_factory=list)
    warnings: List[str] = Field(default_factory=list)


class FeedbackValidator:
    """Validates feedback records and enforces ground-truth integrity."""

    VALID_CONVERSION_OUTCOMES = {0, 1, True, False}
    VALID_FOLLOWUP_OUTCOMES = {"positive_response", "no_response", "negative_response"}
    VERIFIED_SOURCES = {
        FeedbackSource.CRM_WEBHOOK,
        FeedbackSource.ERP_BILLING_FEED,
        FeedbackSource.AUDIT_REVIEW,
    }

    def __init__(self) -> None:
        self._seen_feedback_ids: Set[str] = set()
        self._seen_prediction_keys: Set[Tuple[str, str, str]] = set()

    def validate_record(self, record: FeedbackRecord) -> FeedbackValidationResult:
        """Validate an individual feedback record for schema, domain, and evaluation eligibility."""
        errors: List[str] = []
        warnings: List[str] = []

        # 1. Deduplication check
        if record.feedback_id in self._seen_feedback_ids:
            errors.append(f"Duplicate feedback_id detected: '{record.feedback_id}'.")

        pred_key = (record.prediction_id, record.feedback_category.value, record.feedback_source.value)
        if pred_key in self._seen_prediction_keys:
            warnings.append(
                f"Duplicate feedback key ({pred_key}) detected. Multiple submissions for same prediction."
            )

        # 2. Required identifier checks
        if not record.prediction_id or not record.prediction_id.strip():
            errors.append("prediction_id cannot be empty.")
        if not record.lead_id or not record.lead_id.strip():
            errors.append("lead_id cannot be empty.")
        if not record.model_name or not record.model_name.strip():
            errors.append("model_name cannot be empty.")

        # 3. Model domain checks
        is_eligible_eval = False
        if "conversion" in record.model_name.lower():
            if record.actual_outcome is not None:
                if record.actual_outcome not in self.VALID_CONVERSION_OUTCOMES:
                    errors.append(
                        f"Invalid actual_outcome '{record.actual_outcome}' for conversion model. Expected 0 or 1."
                    )
                else:
                    # Conversion ground truth qualification
                    if record.feedback_category in (FeedbackCategory.LEAD_CONVERTED, FeedbackCategory.LEAD_DID_NOT_CONVERT):
                        is_eligible_eval = True
                    elif record.feedback_source in self.VERIFIED_SOURCES:
                        is_eligible_eval = True
                    else:
                        warnings.append(
                            "Subjective sales feedback with outcome cannot be treated as verified ground truth without ERP/CRM audit confirmation."
                        )
            else:
                if record.feedback_category in (FeedbackCategory.PREDICTION_CORRECT, FeedbackCategory.PREDICTION_INCORRECT, FeedbackCategory.SALES_REP_CORRECTION):
                    warnings.append(
                        "Subjective perception feedback without observed PO/contract outcome. Excluded from quantitative metric evaluation."
                    )

        elif "followup" in record.model_name.lower():
            if record.actual_outcome is not None:
                if str(record.actual_outcome).lower() not in self.VALID_FOLLOWUP_OUTCOMES:
                    errors.append(
                        f"Invalid actual_outcome '{record.actual_outcome}' for followup model. Expected one of {self.VALID_FOLLOWUP_OUTCOMES}."
                    )
                else:
                    is_eligible_eval = True

        # 4. Strict Non-conflation guard: Unobserved outcomes are NOT negative outcomes
        if record.actual_outcome is None and record.feedback_category not in (
            FeedbackCategory.PREDICTION_CORRECT,
            FeedbackCategory.PREDICTION_INCORRECT,
            FeedbackCategory.SALES_REP_CORRECTION,
        ):
            warnings.append(
                "Unobserved commercial outcome must not be imputed as a negative conversion outcome."
            )

        is_valid = len(errors) == 0
        if is_valid:
            self._seen_feedback_ids.add(record.feedback_id)
            self._seen_prediction_keys.add(pred_key)

        return FeedbackValidationResult(
            is_valid=is_valid,
            is_eligible_for_evaluation=is_eligible_eval and is_valid,
            errors=errors,
            warnings=warnings,
        )

    def reset(self) -> None:
        """Reset deduplication caches."""
        self._seen_feedback_ids.clear()
        self._seen_prediction_keys.clear()
