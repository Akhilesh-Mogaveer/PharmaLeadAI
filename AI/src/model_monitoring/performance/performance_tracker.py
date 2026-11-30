"""Historical tracking of model evaluation runs across monitoring windows.

Maintains an evaluation log, slices performance by time window or batch, and
interfaces with verified feedback streams.
"""

from __future__ import annotations
import datetime
from typing import Dict, List, Any, Optional
from pydantic import BaseModel, Field
from .metrics_calculator import MetricsCalculator, ModelPerformanceMetrics
from ..feedback.feedback_schema import FeedbackRecord


class EvaluationWindow(BaseModel):
    """Specification of a monitoring evaluation window."""
    window_id: str
    start_time: str
    end_time: str
    description: str = "Standard Monitoring Window"


class PerformanceTracker:
    """Records evaluation runs, groups verified feedback, and produces time-window metrics."""

    def __init__(self, metrics_calculator: Optional[MetricsCalculator] = None) -> None:
        self.calculator = metrics_calculator or MetricsCalculator()
        self._history: List[Dict[str, Any]] = []

    def evaluate_verified_feedback(
        self,
        feedback_records: List[FeedbackRecord],
        model_name: str = "conversion_model",
        model_version: str = "v1.0.0",
        window: Optional[EvaluationWindow] = None,
    ) -> ModelPerformanceMetrics:
        """Evaluate performance strictly using verified ground-truth feedback records."""
        # Filter for verified ground truth and targeted model
        eligible = [
            r for r in feedback_records
            if r.is_verified_ground_truth
            and r.actual_outcome is not None
            and r.predicted_outcome is not None
            and model_name.lower() in r.model_name.lower()
        ]

        if not eligible:
            metrics = ModelPerformanceMetrics(
                model_name=model_name,
                model_version=model_version,
                sample_count=0,
                is_sufficient_sample_size=False,
                insufficient_data_reason="No verified ground-truth feedback records found for this model.",
            )
            self._log_run(metrics, window)
            return metrics

        if "conversion" in model_name.lower():
            y_true = [int(r.actual_outcome) for r in eligible]
            y_pred = [int(r.predicted_outcome) for r in eligible]
            y_prob = [
                float(r.predicted_probability) if r.predicted_probability is not None else float(r.predicted_outcome)
                for r in eligible
            ]
            metrics = self.calculator.calculate_binary_metrics(
                y_true=y_true,
                y_pred=y_pred,
                y_prob=y_prob,
                model_name=model_name,
                model_version=model_version,
            )
        else:
            y_true = [str(r.actual_outcome) for r in eligible]
            y_pred = [str(r.predicted_outcome) for r in eligible]
            metrics = self.calculator.calculate_multiclass_metrics(
                y_true=y_true,
                y_pred=y_pred,
                model_name=model_name,
                model_version=model_version,
            )

        self._log_run(metrics, window)
        return metrics

    def _log_run(self, metrics: ModelPerformanceMetrics, window: Optional[EvaluationWindow]) -> None:
        """Persist evaluation snapshot to history log."""
        entry = {
            "timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            "window": window.model_dump() if window else None,
            "metrics": metrics.model_dump(),
        }
        self._history.append(entry)

    def get_history(self) -> List[Dict[str, Any]]:
        """Retrieve evaluation log history."""
        return list(self._history)
