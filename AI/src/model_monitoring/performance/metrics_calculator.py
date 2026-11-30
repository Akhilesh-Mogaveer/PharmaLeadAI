"""Metrics calculation engine for production AI model performance monitoring.

Computes comprehensive classification, calibration, and confidence distribution
metrics for binary and multiclass models with sample-size sufficiency guards.
"""

from __future__ import annotations
from typing import Dict, List, Any, Optional, Union
import numpy as np
from pydantic import BaseModel, Field
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    roc_auc_score,
    average_precision_score,
    brier_score_loss,
    confusion_matrix,
    log_loss,
)


class ModelPerformanceMetrics(BaseModel):
    """Encapsulates evaluated performance metrics over a monitoring window."""
    model_name: str
    model_version: str
    sample_count: int
    is_sufficient_sample_size: bool = True
    insufficient_data_reason: Optional[str] = None
    accuracy: Optional[float] = None
    precision: Optional[float] = None
    recall: Optional[float] = None
    f1_score: Optional[float] = None
    roc_auc: Optional[float] = None
    pr_auc: Optional[float] = None
    brier_score: Optional[float] = None
    log_loss_value: Optional[float] = None
    confusion_matrix: Optional[List[List[int]]] = None
    confidence_distribution: Dict[str, float] = Field(default_factory=dict)
    class_distribution: Dict[str, int] = Field(default_factory=dict)


class MetricsCalculator:
    """Calculates statistical performance and calibration metrics with validation guards."""

    DEFAULT_MIN_SAMPLES = 20

    def __init__(self, min_samples: int = DEFAULT_MIN_SAMPLES) -> None:
        self.min_samples = min_samples

    def calculate_binary_metrics(
        self,
        y_true: Union[List[int], np.ndarray],
        y_pred: Union[List[int], np.ndarray],
        y_prob: Union[List[float], np.ndarray],
        model_name: str = "conversion_model",
        model_version: str = "v1.0.0",
    ) -> ModelPerformanceMetrics:
        """Compute metrics for binary lead conversion prediction models."""
        y_t = np.asarray(y_true).astype(int)
        y_p = np.asarray(y_pred).astype(int)
        y_pr = np.asarray(y_prob).astype(float)

        n_samples = len(y_t)
        class_dist = {str(k): int(v) for k, v in zip(*np.unique(y_t, return_counts=True))}

        if n_samples < self.min_samples:
            return ModelPerformanceMetrics(
                model_name=model_name,
                model_version=model_version,
                sample_count=n_samples,
                is_sufficient_sample_size=False,
                insufficient_data_reason=(
                    f"Sample count ({n_samples}) is below minimum statistical reliability threshold ({self.min_samples}). "
                    "Metrics suppressed to prevent high-variance false alarms."
                ),
                class_distribution=class_dist,
            )

        acc = float(accuracy_score(y_t, y_p))
        prec = float(precision_score(y_t, y_p, zero_division=0))
        rec = float(recall_score(y_t, y_p, zero_division=0))
        f1 = float(f1_score(y_t, y_p, zero_division=0))

        try:
            roc_auc = float(roc_auc_score(y_t, y_pr))
        except Exception:
            roc_auc = 0.50

        try:
            pr_auc = float(average_precision_score(y_t, y_pr))
        except Exception:
            pr_auc = float(np.mean(y_t))

        brier = float(brier_score_loss(y_t, y_pr))
        cm = confusion_matrix(y_t, y_p).tolist()

        # Confidence distribution
        conf_dist = {
            "mean": round(float(np.mean(y_pr)), 4),
            "std": round(float(np.std(y_pr)), 4),
            "median": round(float(np.median(y_pr)), 4),
            "p25": round(float(np.percentile(y_pr, 25)), 4),
            "p75": round(float(np.percentile(y_pr, 75)), 4),
        }

        return ModelPerformanceMetrics(
            model_name=model_name,
            model_version=model_version,
            sample_count=n_samples,
            is_sufficient_sample_size=True,
            accuracy=round(acc, 4),
            precision=round(prec, 4),
            recall=round(rec, 4),
            f1_score=round(f1, 4),
            roc_auc=round(roc_auc, 4),
            pr_auc=round(pr_auc, 4),
            brier_score=round(brier, 4),
            confusion_matrix=cm,
            confidence_distribution=conf_dist,
            class_distribution=class_dist,
        )

    def calculate_multiclass_metrics(
        self,
        y_true: Union[List[str], np.ndarray],
        y_pred: Union[List[str], np.ndarray],
        y_prob_matrix: Optional[np.ndarray] = None,
        class_labels: Optional[List[str]] = None,
        model_name: str = "followup_model",
        model_version: str = "v1.0.0",
    ) -> ModelPerformanceMetrics:
        """Compute metrics for multiclass follow-up outcome prediction models."""
        y_t = np.asarray(y_true)
        y_p = np.asarray(y_pred)
        n_samples = len(y_t)

        labels = class_labels or sorted(list(set(y_t) | set(y_p)))
        class_dist = {str(k): int(v) for k, v in zip(*np.unique(y_t, return_counts=True))}

        if n_samples < self.min_samples:
            return ModelPerformanceMetrics(
                model_name=model_name,
                model_version=model_version,
                sample_count=n_samples,
                is_sufficient_sample_size=False,
                insufficient_data_reason=(
                    f"Sample count ({n_samples}) is below minimum statistical reliability threshold ({self.min_samples})."
                ),
                class_distribution=class_dist,
            )

        acc = float(accuracy_score(y_t, y_p))
        prec = float(precision_score(y_t, y_p, labels=labels, average="weighted", zero_division=0))
        rec = float(recall_score(y_t, y_p, labels=labels, average="weighted", zero_division=0))
        f1 = float(f1_score(y_t, y_p, labels=labels, average="weighted", zero_division=0))
        cm = confusion_matrix(y_t, y_p, labels=labels).tolist()

        ll = None
        if y_prob_matrix is not None:
            try:
                ll = round(float(log_loss(y_t, y_prob_matrix, labels=labels)), 4)
            except Exception:
                ll = None

        return ModelPerformanceMetrics(
            model_name=model_name,
            model_version=model_version,
            sample_count=n_samples,
            is_sufficient_sample_size=True,
            accuracy=round(acc, 4),
            precision=round(prec, 4),
            recall=round(rec, 4),
            f1_score=round(f1, 4),
            log_loss_value=ll,
            confusion_matrix=cm,
            class_distribution=class_dist,
        )
