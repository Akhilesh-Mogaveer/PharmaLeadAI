"""Prediction drift detection engine for model output probability and class shifts.

Monitors shifts in predicted conversion probability distributions, binary decision
classes, and follow-up outcome categorical distributions against reference inference.
"""

from __future__ import annotations
import numpy as np
import pandas as pd
from typing import Dict, List, Any, Optional
from scipy.stats import ks_2samp, chisquare
from pydantic import BaseModel, Field
from .feature_drift import calculate_psi, calculate_categorical_psi, DriftSeverity


class PredictionDriftResult(BaseModel):
    """Statistical report of inference prediction drift."""
    output_target: str  # "conversion_probability", "predicted_conversion_class", "followup_outcome"
    test_method: str
    test_statistic: float
    p_value: float
    psi_score: float
    drift_detected: bool
    severity: str
    reference_mean: Optional[float] = None
    current_mean: Optional[float] = None
    summary: str


class PredictionDriftDetector:
    """Detects shifts in model prediction outputs over monitoring windows."""

    def __init__(
        self,
        ref_probabilities: Optional[np.ndarray] = None,
        ref_classes: Optional[np.ndarray] = None,
        alpha_p_value: float = 0.05,
        psi_moderate_threshold: float = 0.10,
        psi_significant_threshold: float = 0.25,
    ) -> None:
        self.ref_probabilities = np.asarray(ref_probabilities) if ref_probabilities is not None else None
        self.ref_classes = np.asarray(ref_classes) if ref_classes is not None else None
        self.alpha_p_value = alpha_p_value
        self.psi_mod_thresh = psi_moderate_threshold
        self.psi_sig_thresh = psi_significant_threshold

    def evaluate_probability_drift(
        self,
        current_probabilities: np.ndarray,
        target_name: str = "conversion_probability",
    ) -> Optional[PredictionDriftResult]:
        """Detect drift in continuous predicted probability distributions (e.g. Model A)."""
        if self.ref_probabilities is None or len(self.ref_probabilities) < 5 or len(current_probabilities) < 5:
            return None

        ref_p = self.ref_probabilities[~np.isnan(self.ref_probabilities)]
        curr_p = current_probabilities[~np.isnan(current_probabilities)]

        # Two-sample KS test
        ks_res = ks_2samp(ref_p, curr_p)
        stat = float(ks_res.statistic)
        p_val = float(ks_res.pvalue)

        # PSI
        psi_val = calculate_psi(ref_p, curr_p)

        ref_m = float(np.mean(ref_p))
        curr_m = float(np.mean(curr_p))

        drift_detected = p_val < self.alpha_p_value or psi_val >= self.psi_mod_thresh
        if psi_val >= self.psi_sig_thresh:
            sev = DriftSeverity.SIGNIFICANT
            summary = (
                f"Significant shift in {target_name} distribution (PSI={psi_val:.3f}, p={p_val:.4f}). "
                f"Mean shifted from {ref_m:.3f} to {curr_m:.3f}."
            )
        elif psi_val >= self.psi_mod_thresh or p_val < self.alpha_p_value:
            sev = DriftSeverity.MODERATE
            summary = (
                f"Moderate shift in {target_name} (PSI={psi_val:.3f}, p={p_val:.4f}). "
                f"Mean changed from {ref_m:.3f} to {curr_m:.3f}."
            )
        else:
            sev = DriftSeverity.NONE
            summary = f"{target_name} distribution is stable (PSI={psi_val:.3f}, p={p_val:.4f})."

        return PredictionDriftResult(
            output_target=target_name,
            test_method="Kolmogorov-Smirnov + PSI",
            test_statistic=round(stat, 4),
            p_value=round(p_val, 4),
            psi_score=round(psi_val, 4),
            drift_detected=drift_detected,
            severity=sev,
            reference_mean=round(ref_m, 4),
            current_mean=round(curr_m, 4),
            summary=summary,
        )

    def evaluate_class_distribution_drift(
        self,
        current_classes: np.ndarray,
        target_name: str = "predicted_conversion_class",
    ) -> Optional[PredictionDriftResult]:
        """Detect drift in discrete predicted class allocations (0 vs 1 or multiclass followup)."""
        if self.ref_classes is None or len(self.ref_classes) < 5 or len(current_classes) < 5:
            return None

        ref_s = pd.Series(self.ref_classes).dropna().astype(str)
        curr_s = pd.Series(current_classes).dropna().astype(str)

        psi_val = calculate_categorical_psi(ref_s, curr_s)

        all_cats = sorted(list(set(ref_s.unique()) | set(curr_s.unique())))
        ref_freq = ref_s.value_counts(normalize=True)
        curr_counts = curr_s.value_counts()

        n_curr = len(curr_s)
        f_obs = [curr_counts.get(c, 0) for c in all_cats]
        f_exp = [max(1.0, ref_freq.get(c, 0.001) * n_curr) for c in all_cats]

        scale = sum(f_obs) / sum(f_exp)
        f_exp = [e * scale for e in f_exp]

        try:
            chi_res = chisquare(f_obs=f_obs, f_exp=f_exp)
            stat = float(chi_res.statistic)
            p_val = float(chi_res.pvalue)
        except Exception:
            stat = 0.0
            p_val = 1.0

        drift_detected = p_val < self.alpha_p_value or psi_val >= self.psi_mod_thresh
        if psi_val >= self.psi_sig_thresh:
            sev = DriftSeverity.SIGNIFICANT
            summary = f"Significant shift in {target_name} categorical proportions (PSI={psi_val:.3f}, p={p_val:.4f})."
        elif psi_val >= self.psi_mod_thresh or p_val < self.alpha_p_value:
            sev = DriftSeverity.MODERATE
            summary = f"Moderate shift in {target_name} category frequencies (PSI={psi_val:.3f}, p={p_val:.4f})."
        else:
            sev = DriftSeverity.NONE
            summary = f"{target_name} categorical distribution is consistent with reference (PSI={psi_val:.3f}, p={p_val:.4f})."

        return PredictionDriftResult(
            output_target=target_name,
            test_method="Chi-Square + PSI",
            test_statistic=round(stat, 4),
            p_value=round(p_val, 4),
            psi_score=round(psi_val, 4),
            drift_detected=drift_detected,
            severity=sev,
            summary=summary,
        )
