"""Ingestion and storage processing for prediction feedback in PharmaLead AI.

Processes incoming feedback streams, enforcing validation, deduplication, and
segregating objective ground truth from subjective operational feedback.
"""

from __future__ import annotations
from typing import Dict, List, Optional, Tuple, Any
from .feedback_schema import FeedbackRecord, FeedbackCategory
from .feedback_validator import FeedbackValidator, FeedbackValidationResult


class FeedbackProcessor:
    """Orchestrates validation, deduplication, and segregation of prediction feedback."""

    def __init__(self, validator: Optional[FeedbackValidator] = None) -> None:
        self.validator = validator or FeedbackValidator()
        self._all_records: List[FeedbackRecord] = []
        self._ground_truth_records: List[FeedbackRecord] = []
        self._subjective_records: List[FeedbackRecord] = []
        self._rejection_log: List[Dict[str, Any]] = []

    def ingest_feedback(self, record: FeedbackRecord) -> Tuple[bool, FeedbackValidationResult]:
        """Validate and ingest an individual feedback record."""
        val_res = self.validator.validate_record(record)
        if not val_res.is_valid:
            self._rejection_log.append({
                "feedback_id": record.feedback_id,
                "prediction_id": record.prediction_id,
                "errors": val_res.errors,
            })
            return False, val_res

        self._all_records.append(record)

        if val_res.is_eligible_for_evaluation:
            # Verified objective outcome
            record.is_verified_ground_truth = True
            self._ground_truth_records.append(record)
        else:
            # Subjective observation
            record.is_verified_ground_truth = False
            self._subjective_records.append(record)

        return True, val_res

    def ingest_batch(self, records: List[FeedbackRecord]) -> Dict[str, int]:
        """Ingest a collection of feedback records."""
        accepted = 0
        rejected = 0
        ground_truth = 0

        for rec in records:
            success, val_res = self.ingest_feedback(rec)
            if success:
                accepted += 1
                if val_res.is_eligible_for_evaluation:
                    ground_truth += 1
            else:
                rejected += 1

        return {
            "total_submitted": len(records),
            "accepted": accepted,
            "rejected": rejected,
            "ground_truth_admitted": ground_truth,
        }

    def get_all_records(self) -> List[FeedbackRecord]:
        """Return all accepted feedback records."""
        return list(self._all_records)

    def get_ground_truth_records(self) -> List[FeedbackRecord]:
        """Return verified ground truth records eligible for model evaluation."""
        return list(self._ground_truth_records)

    def get_subjective_records(self) -> List[FeedbackRecord]:
        """Return subjective qualitative feedback records."""
        return list(self._subjective_records)

    def get_rejections(self) -> List[Dict[str, Any]]:
        """Return audit log of rejected feedback records."""
        return list(self._rejection_log)
