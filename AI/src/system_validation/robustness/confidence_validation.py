"""Confidence validation and calibration checks for prediction outputs."""

from __future__ import annotations
import pandas as pd
from typing import Dict, List, Any, Optional

from ...predictive_ml.inference.prediction_service import LeadPredictionService
from ...predictive_ml.features.feature_builder import FeatureBuilder, compute_engineered_features
from ...predictive_ml.data.dataset_generator import generate_synthetic_lead_dataset


class ConfidenceValidator:
    """Validates calibration, bounds, and uncertainty behavior of predictive outputs."""

    def __init__(self, service: Optional[LeadPredictionService] = None) -> None:
        self.service = service or LeadPredictionService()
        self.feature_builder = FeatureBuilder()

    def validate_confidence_bounds(self) -> Dict[str, Any]:
        """Verify that all conversion probabilities are strictly in [0.0, 1.0] across edge conditions."""
        test_profiles = [
            # Profile 1: Near-zero prospect
            {"requested_quantity": 1, "budget_inr": 100.0, "engagement_score": 5.0, "qualification_score": 10.0, "verification_trust_score": 20.0},
            # Profile 2: High conversion prospect
            {"requested_quantity": 5000, "budget_inr": 4000000.0, "engagement_score": 95.0, "qualification_score": 95.0, "verification_trust_score": 90.0},
            # Profile 3: Extreme volume outlier
            {"requested_quantity": 500000, "budget_inr": 500000000.0, "engagement_score": 50.0, "qualification_score": 70.0, "verification_trust_score": 75.0},
        ]

        bounded_ok = True
        probabilities = []

        for p in test_profiles:
            df = generate_synthetic_lead_dataset(n_samples=1, random_seed=42)
            for k, v in p.items():
                df[k] = v

            preds = self.service.predict_batch(df)
            prob = preds[0].conversion_probability

            if prob is None or not (0.0 <= prob <= 1.0):
                bounded_ok = False
            probabilities.append(prob)

        return {
            "test_name": "validate_confidence_bounds",
            "passed": bounded_ok,
            "sample_probabilities": probabilities,
            "all_strictly_bounded": bounded_ok,
        }

    def validate_uncertainty_under_high_missingness(self) -> Dict[str, Any]:
        """Verify that model reports uncertainty or does not claim extreme 0.99+ certainty when inputs are 80% absent."""
        df = generate_synthetic_lead_dataset(n_samples=1, random_seed=42)
        df["requested_quantity"] = 100
        df["budget_inr"] = 50000.0
        df["engagement_score"] = 50.0
        df["response_delay_hours"] = 48.0
        df["qualification_score"] = 50.0
        df["verification_trust_score"] = 30.0
        df["missing_fields_count"] = 8  # Severe evidence gap

        preds = self.service.predict_batch(df)
        prob = float(preds[0].conversion_probability)

        # Under severe missingness, probability should remain moderate (e.g., between 0.10 and 0.85), not extreme 0.99+
        not_overconfident = 0.10 <= prob <= 0.85

        return {
            "test_name": "validate_uncertainty_under_high_missingness",
            "passed": not_overconfident,
            "probability_under_missingness": prob,
            "avoids_unsupported_overconfidence": not_overconfident,
        }
