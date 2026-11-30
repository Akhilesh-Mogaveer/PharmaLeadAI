"""Feature drift detection engine using KS-tests, Chi-square tests, and Population Stability Index.

Detects covariate shifts in numerical and categorical lead attributes against an
established reference dataset.
"""

from __future__ import annotations
import numpy as np
import pandas as pd
from typing import Dict, List, Any, Tuple, Optional
from scipy.stats import ks_2samp, chisquare
from pydantic import BaseModel, Field


class DriftSeverity(str):
    NONE = "NONE"
    MODERATE = "MODERATE"
    SIGNIFICANT = "SIGNIFICANT"


class FeatureDriftResult(BaseModel):
    """Statistical drift report for an individual feature."""
    feature_name: str
    feature_type: str  # "numerical" or "categorical"
    statistical_test: str  # "Kolmogorov-Smirnov" or "Chi-Square"
    test_statistic: float
    p_value: float
    psi_score: float
    drift_detected: bool
    severity: str
    interpretation: str


def calculate_psi(
    reference: np.ndarray,
    current: np.ndarray,
    num_bins: int = 10,
    epsilon: float = 1e-4,
) -> float:
    """Compute Population Stability Index (PSI) between reference and current samples.
    
    PSI < 0.10: No significant change
    0.10 <= PSI <= 0.25: Moderate change / mild drift
    PSI > 0.25: Significant distributional shift
    """
    ref = reference[~np.isnan(reference)]
    curr = current[~np.isnan(current)]

    if len(ref) == 0 or len(curr) == 0:
        return 0.0

    # Determine quantile bins from reference
    quantiles = np.linspace(0, 100, num_bins + 1)
    bins = np.percentile(ref, quantiles)
    bins = np.unique(bins)

    if len(bins) < 2:
        return 0.0

    # Ensure edge coverage
    bins[0] = -np.inf
    bins[-1] = np.inf

    ref_counts, _ = np.histogram(ref, bins=bins)
    curr_counts, _ = np.histogram(curr, bins=bins)

    ref_pct = (ref_counts / len(ref)) + epsilon
    curr_pct = (curr_counts / len(curr)) + epsilon

    # Re-normalize to sum to 1
    ref_pct /= np.sum(ref_pct)
    curr_pct /= np.sum(curr_pct)

    psi_val = np.sum((curr_pct - ref_pct) * np.log(curr_pct / ref_pct))
    return float(max(0.0, psi_val))


def calculate_categorical_psi(
    ref_series: pd.Series,
    curr_series: pd.Series,
    epsilon: float = 1e-4,
) -> float:
    """Compute PSI for categorical distributions."""
    all_categories = sorted(list(set(ref_series.dropna().unique()) | set(curr_series.dropna().unique())))
    if not all_categories:
        return 0.0

    ref_counts = ref_series.value_counts(normalize=True).to_dict()
    curr_counts = curr_series.value_counts(normalize=True).to_dict()

    psi_val = 0.0
    for cat in all_categories:
        r_pct = ref_counts.get(cat, 0.0) + epsilon
        c_pct = curr_counts.get(cat, 0.0) + epsilon
        psi_val += (c_pct - r_pct) * np.log(c_pct / r_pct)

    return float(max(0.0, psi_val))


class FeatureDriftDetector:
    """Detects covariate drift in individual and collections of lead features."""

    DEFAULT_NUMERICAL_FEATURES = [
        "qualification_score",
        "verification_trust_score",
        "engagement_score",
        "response_delay_hours",
        "budget_inr",
        "num_interactions",
        "lead_age_days",
    ]

    DEFAULT_CATEGORICAL_FEATURES = [
        "organization_type",
        "product_category",
        "purchase_intent",
        "geographic_region",
        "inquiry_type",
    ]

    def __init__(
        self,
        reference_data: pd.DataFrame,
        alpha_p_value: float = 0.05,
        psi_moderate_threshold: float = 0.10,
        psi_significant_threshold: float = 0.25,
    ) -> None:
        self.reference_data = reference_data.copy()
        self.alpha_p_value = alpha_p_value
        self.psi_mod_thresh = psi_moderate_threshold
        self.psi_sig_thresh = psi_significant_threshold

    def evaluate_numerical_feature(
        self,
        current_data: pd.DataFrame,
        feature_name: str,
    ) -> Optional[FeatureDriftResult]:
        """Evaluate distribution drift on a continuous numerical attribute."""
        if feature_name not in self.reference_data.columns or feature_name not in current_data.columns:
            return None

        ref_vals = self.reference_data[feature_name].dropna().values.astype(float)
        curr_vals = current_data[feature_name].dropna().values.astype(float)

        if len(ref_vals) < 5 or len(curr_vals) < 5:
            return None

        # Two-sample Kolmogorov-Smirnov test
        ks_res = ks_2samp(ref_vals, curr_vals)
        stat = float(ks_res.statistic)
        p_val = float(ks_res.pvalue)

        # PSI computation
        psi_val = calculate_psi(ref_vals, curr_vals)

        # Severity assessment
        drift_detected = p_val < self.alpha_p_value or psi_val >= self.psi_mod_thresh
        if psi_val >= self.psi_sig_thresh:
            severity = DriftSeverity.SIGNIFICANT
            interp = f"Statistically significant shift detected (PSI={psi_val:.3f}, p={p_val:.4f}). Distribution has materially diverged."
        elif psi_val >= self.psi_mod_thresh or p_val < self.alpha_p_value:
            severity = DriftSeverity.MODERATE
            interp = f"Moderate distribution shift detected (PSI={psi_val:.3f}, p={p_val:.4f}). Monitor for progression."
        else:
            severity = DriftSeverity.NONE
            interp = f"Feature distribution matches reference within statistical tolerance (PSI={psi_val:.3f}, p={p_val:.4f})."

        return FeatureDriftResult(
            feature_name=feature_name,
            feature_type="numerical",
            statistical_test="Kolmogorov-Smirnov",
            test_statistic=round(stat, 4),
            p_value=round(p_val, 4),
            psi_score=round(psi_val, 4),
            drift_detected=drift_detected,
            severity=severity,
            interpretation=interp,
        )

    def evaluate_categorical_feature(
        self,
        current_data: pd.DataFrame,
        feature_name: str,
    ) -> Optional[FeatureDriftResult]:
        """Evaluate category frequency shift using Chi-Square and categorical PSI."""
        if feature_name not in self.reference_data.columns or feature_name not in current_data.columns:
            return None

        ref_s = self.reference_data[feature_name].dropna().astype(str)
        curr_s = current_data[feature_name].dropna().astype(str)

        if len(ref_s) < 5 or len(curr_s) < 5:
            return None

        psi_val = calculate_categorical_psi(ref_s, curr_s)

        # Chi-square test on aligned contingency counts
        all_cats = sorted(list(set(ref_s.unique()) | set(curr_s.unique())))
        ref_freq = ref_s.value_counts(normalize=True)
        curr_counts = curr_s.value_counts()

        # Expected counts in current based on reference probabilities
        n_curr = len(curr_s)
        f_obs = [curr_counts.get(c, 0) for c in all_cats]
        f_exp = [max(1.0, ref_freq.get(c, 0.001) * n_curr) for c in all_cats]

        # Rescale f_exp to match sum(f_obs)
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
            severity = DriftSeverity.SIGNIFICANT
            interp = f"Significant categorical frequency shift (PSI={psi_val:.3f}, Chi2 p={p_val:.4f})."
        elif psi_val >= self.psi_mod_thresh or p_val < self.alpha_p_value:
            severity = DriftSeverity.MODERATE
            interp = f"Moderate categorical category proportion shift (PSI={psi_val:.3f}, Chi2 p={p_val:.4f})."
        else:
            severity = DriftSeverity.NONE
            interp = f"Category proportions align with baseline reference (PSI={psi_val:.3f}, Chi2 p={p_val:.4f})."

        return FeatureDriftResult(
            feature_name=feature_name,
            feature_type="categorical",
            statistical_test="Chi-Square",
            test_statistic=round(stat, 4),
            p_value=round(p_val, 4),
            psi_score=round(psi_val, 4),
            drift_detected=drift_detected,
            severity=severity,
            interpretation=interp,
        )

    def evaluate_all_features(
        self,
        current_data: pd.DataFrame,
    ) -> List[FeatureDriftResult]:
        """Run drift checks across all standard lead numerical and categorical attributes."""
        results: List[FeatureDriftResult] = []

        for feat in self.DEFAULT_NUMERICAL_FEATURES:
            res = self.evaluate_numerical_feature(current_data, feat)
            if res:
                results.append(res)

        for feat in self.DEFAULT_CATEGORICAL_FEATURES:
            res = self.evaluate_categorical_feature(current_data, feat)
            if res:
                results.append(res)

        return results
