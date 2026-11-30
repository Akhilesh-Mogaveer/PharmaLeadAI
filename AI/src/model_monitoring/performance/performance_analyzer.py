"""Comparative performance analysis and degradation detection for monitored AI models.

Compares active window metrics against established deployment baselines, detects
statistically meaningful degradation, and flags retrain candidates.
"""

from __future__ import annotations
import enum
from typing import Dict, List, Any, Optional
from pydantic import BaseModel, Field
from .metrics_calculator import ModelPerformanceMetrics


class HealthStatus(str, enum.Enum):
    """Operational health status of a deployed predictive model."""
    HEALTHY = "HEALTHY"
    WARNING = "WARNING"
    DEGRADED = "DEGRADED"
    INSUFFICIENT_DATA = "INSUFFICIENT_DATA"


class PerformanceComparisonResult(BaseModel):
    """Comparative report contrasting active metrics with the baseline benchmark."""
    model_name: str
    model_version: str
    status: HealthStatus
    metric_deltas: Dict[str, float] = Field(default_factory=dict)
    flagged_issues: List[str] = Field(default_factory=list)
    recommendations: List[str] = Field(default_factory=list)
    baseline_metrics: Dict[str, float] = Field(default_factory=dict)
    current_metrics: Dict[str, float] = Field(default_factory=dict)


class PerformanceAnalyzer:
    """Analyzes model performance deltas against deployment benchmarks."""

    # Default baseline from Phase 6 Champion Random Forest Model
    DEFAULT_CONVERSION_BASELINE = {
        "accuracy": 0.7440,
        "precision": 0.7310,
        "recall": 0.7820,
        "f1_score": 0.7556,
        "roc_auc": 0.7689,
        "brier_score": 0.1742,
    }

    def __init__(
        self,
        baseline_metrics: Optional[Dict[str, float]] = None,
        f1_drop_threshold: float = -0.05,
        roc_auc_drop_threshold: float = -0.05,
        brier_increase_threshold: float = 0.05,
    ) -> None:
        self.baseline_metrics = baseline_metrics or self.DEFAULT_CONVERSION_BASELINE
        self.f1_drop_threshold = f1_drop_threshold
        self.roc_auc_drop_threshold = roc_auc_drop_threshold
        self.brier_increase_threshold = brier_increase_threshold

    def compare_against_baseline(
        self,
        current: ModelPerformanceMetrics,
    ) -> PerformanceComparisonResult:
        """Compare current monitoring window metrics against baseline and assess model health."""
        if not current.is_sufficient_sample_size:
            return PerformanceComparisonResult(
                model_name=current.model_name,
                model_version=current.model_version,
                status=HealthStatus.INSUFFICIENT_DATA,
                flagged_issues=[current.insufficient_data_reason or "Insufficient evaluation sample size."],
                recommendations=["Accumulate additional verified outcome labels before computing alert triggers."],
                baseline_metrics=self.baseline_metrics,
                current_metrics={},
            )

        deltas: Dict[str, float] = {}
        curr_dict: Dict[str, float] = {}
        issues: List[str] = []
        recommendations: List[str] = []

        for metric_name, base_val in self.baseline_metrics.items():
            curr_val = getattr(current, metric_name, None)
            if curr_val is not None:
                curr_dict[metric_name] = round(float(curr_val), 4)
                delta = round(curr_val - base_val, 4)
                deltas[metric_name] = delta

        # Check F1 degradation
        f1_delta = deltas.get("f1_score", 0.0)
        roc_delta = deltas.get("roc_auc", 0.0)
        brier_delta = deltas.get("brier_score", 0.0)

        is_degraded = False
        is_warning = False

        if f1_delta <= self.f1_drop_threshold:
            issues.append(f"Significant drop in F1-score ({f1_delta:+.4f} vs baseline {self.baseline_metrics.get('f1_score'):.4f}).")
            is_degraded = True
        elif f1_delta <= -0.02:
            issues.append(f"Minor decline in F1-score ({f1_delta:+.4f}).")
            is_warning = True

        if roc_delta <= self.roc_auc_drop_threshold:
            issues.append(f"Significant drop in ROC-AUC ({roc_delta:+.4f} vs baseline {self.baseline_metrics.get('roc_auc'):.4f}).")
            is_degraded = True
        elif roc_delta <= -0.02:
            issues.append(f"Minor decline in ROC-AUC ({roc_delta:+.4f}).")
            is_warning = True

        if brier_delta >= self.brier_increase_threshold:
            issues.append(f"Degraded probability calibration: Brier score increased by {brier_delta:+.4f}.")
            is_warning = True

        # Health assignment
        if is_degraded:
            status = HealthStatus.DEGRADED
            recommendations.append("Trigger candidate model retraining evaluation with recent verified data.")
            recommendations.append("Investigate feature drift in top predictive drivers.")
        elif is_warning:
            status = HealthStatus.WARNING
            recommendations.append("Monitor next batch closely; check if false positives cluster in specific clinical segments.")
        else:
            status = HealthStatus.HEALTHY
            recommendations.append("Model continues to perform within expected tolerance boundaries.")

        return PerformanceComparisonResult(
            model_name=current.model_name,
            model_version=current.model_version,
            status=status,
            metric_deltas=deltas,
            flagged_issues=issues,
            recommendations=recommendations,
            baseline_metrics=self.baseline_metrics,
            current_metrics=curr_dict,
        )
