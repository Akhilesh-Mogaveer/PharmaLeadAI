"""Integrated drift detection coordinator for data features and model predictions.

Orchestrates multi-feature covariate drift analysis, prediction distribution monitoring,
and enforces critical causal/methodological guardrails regarding drift vs performance.
"""

from __future__ import annotations
import numpy as np
import pandas as pd
from typing import Dict, List, Any, Optional
from pydantic import BaseModel, Field
from .feature_drift import FeatureDriftDetector, FeatureDriftResult, DriftSeverity
from .prediction_drift import PredictionDriftDetector, PredictionDriftResult


class ComprehensiveDriftReport(BaseModel):
    """Unified drift detection audit report."""
    reference_sample_count: int
    current_sample_count: int
    data_drift_detected: bool
    prediction_drift_detected: bool
    overall_drift_status: str  # "NO_DRIFT", "MODERATE_DRIFT", "SIGNIFICANT_DRIFT"
    drifted_features: List[str] = Field(default_factory=list)
    feature_drift_results: List[FeatureDriftResult] = Field(default_factory=list)
    prediction_drift_results: List[PredictionDriftResult] = Field(default_factory=list)
    methodological_disclaimer: str
    operational_recommendations: List[str] = Field(default_factory=list)


class DriftDetector:
    """Coordinates covariate and prediction drift analysis against a documented reference baseline."""

    CAUSALITY_DISCLAIMER = (
        "METHODOLOGICAL NOTICE: Feature distribution shift (data drift) or output shift (prediction drift) "
        "does NOT automatically signify model performance deterioration. Concept drift cannot be claimed "
        "solely from feature shifts without verified ground-truth commercial outcomes."
    )

    def __init__(
        self,
        reference_data: pd.DataFrame,
        reference_probabilities: Optional[np.ndarray] = None,
        reference_classes: Optional[np.ndarray] = None,
        alpha_p_value: float = 0.05,
        psi_moderate_threshold: float = 0.10,
        psi_significant_threshold: float = 0.25,
    ) -> None:
        self.reference_data = reference_data.copy()
        self.feature_detector = FeatureDriftDetector(
            reference_data=reference_data,
            alpha_p_value=alpha_p_value,
            psi_moderate_threshold=psi_moderate_threshold,
            psi_significant_threshold=psi_significant_threshold,
        )
        self.prediction_detector = PredictionDriftDetector(
            ref_probabilities=reference_probabilities,
            ref_classes=reference_classes,
            alpha_p_value=alpha_p_value,
            psi_moderate_threshold=psi_moderate_threshold,
            psi_significant_threshold=psi_significant_threshold,
        )

    def detect_drift(
        self,
        current_data: pd.DataFrame,
        current_probabilities: Optional[np.ndarray] = None,
        current_classes: Optional[np.ndarray] = None,
    ) -> ComprehensiveDriftReport:
        """Run complete statistical suite for feature covariate drift and prediction drift."""
        # 1. Feature Drift
        feat_results = self.feature_detector.evaluate_all_features(current_data)
        drifted_feats = [r.feature_name for r in feat_results if r.drift_detected]
        has_data_drift = len(drifted_feats) > 0

        # 2. Prediction Drift
        pred_results: List[PredictionDriftResult] = []
        if current_probabilities is not None:
            p_res = self.prediction_detector.evaluate_probability_drift(current_probabilities)
            if p_res:
                pred_results.append(p_res)

        if current_classes is not None:
            c_res = self.prediction_detector.evaluate_class_distribution_drift(current_classes)
            if c_res:
                pred_results.append(c_res)

        has_pred_drift = any(r.drift_detected for r in pred_results)

        # 3. Overall severity
        any_significant = (
            any(r.severity == DriftSeverity.SIGNIFICANT for r in feat_results)
            or any(r.severity == DriftSeverity.SIGNIFICANT for r in pred_results)
        )
        any_moderate = (
            any(r.severity == DriftSeverity.MODERATE for r in feat_results)
            or any(r.severity == DriftSeverity.MODERATE for r in pred_results)
        )

        if any_significant:
            overall_status = DriftSeverity.SIGNIFICANT
        elif any_moderate or has_data_drift or has_pred_drift:
            overall_status = DriftSeverity.MODERATE
        else:
            overall_status = DriftSeverity.NONE

        # 4. Prescriptive recommendations
        recs: List[str] = []
        if has_data_drift:
            recs.append(f"Inspect upstream lead generation channels for shifted attributes: {drifted_feats}.")
            recs.append("Verify if territory expansions or new healthcare facility types explain demographic shifts.")
        if has_pred_drift:
            recs.append("Predicted outcome distribution has shifted; audit downstream sales rep follow-up capacity.")
        if not has_data_drift and not has_pred_drift:
            recs.append("All monitored attributes and model inference outputs match reference baseline.")

        return ComprehensiveDriftReport(
            reference_sample_count=len(self.reference_data),
            current_sample_count=len(current_data),
            data_drift_detected=has_data_drift,
            prediction_drift_detected=has_pred_drift,
            overall_drift_status=overall_status,
            drifted_features=drifted_feats,
            feature_drift_results=feat_results,
            prediction_drift_results=pred_results,
            methodological_disclaimer=self.CAUSALITY_DISCLAIMER,
            operational_recommendations=recs,
        )
