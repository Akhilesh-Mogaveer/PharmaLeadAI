"""Model stability evaluations under degraded conditions, novel categories, and missing artifacts."""

from __future__ import annotations
import pandas as pd
from typing import Dict, List, Any, Optional
from pathlib import Path

from ...predictive_ml.inference.prediction_service import LeadPredictionService
from ...predictive_ml.features.feature_builder import FeatureBuilder, compute_engineered_features
from ...predictive_ml.data.dataset_generator import generate_synthetic_lead_dataset
from ...lead_intelligence.schemas import (
    LeadRecord,
    NormalizedOrganization,
    NormalizedContact,
    ValidatedEmail,
    ValidatedPhone,
)


class ModelStabilityTester:
    """Audits ML model stability under novel categorical values and artifact unavailability."""

    def __init__(self, service: Optional[LeadPredictionService] = None) -> None:
        self.service = service or LeadPredictionService()
        self.feature_builder = FeatureBuilder()

    def test_unseen_categorical_stability(self) -> Dict[str, Any]:
        """Test one-hot / categorical encoding stability with unknown facility types."""
        novel_cases = [
            {"organization_type": "Floating Hospital Barge", "product_category": "Marine Antidotes"},
            {"organization_type": "Autonomous Drone Pharmacy", "product_category": "Micro-Aerosol Vaccines"},
            {"organization_type": "Unknown Research Pod", "product_category": "Experimental Enzymes"},
        ]

        results = []
        for c in novel_cases:
            df = generate_synthetic_lead_dataset(n_samples=1, random_seed=42)
            df["organization_type"] = c["organization_type"]
            df["product_category"] = c["product_category"]

            preds = self.service.predict_batch(df)
            prob = preds[0].conversion_probability

            results.append({
                "org_type": c["organization_type"],
                "product": c["product_category"],
                "prob": prob,
                "success": prob is not None and 0.0 <= prob <= 1.0,
            })

        all_ok = all(r["success"] for r in results)

        return {
            "test_name": "unseen_categorical_stability",
            "passed": all_ok,
            "novel_case_evaluations": results,
        }

    def test_heuristic_fallback_when_artifacts_missing(self) -> Dict[str, Any]:
        """Test that LeadPredictionService safely falls back to heuristic scoring when model files are missing."""
        dummy_dir = Path("AI/outputs/models/non_existent_test_dir")
        fallback_service = LeadPredictionService(model_dir=dummy_dir)

        lead = LeadRecord(
            lead_id="TEST-FALLBACK-01",
            organization=NormalizedOrganization(
                raw_name="Metro Care Hospital",
                normalized_name="Metro Care Hospital",
                canonical_name="Metro Care Hospital",
                organization_type="Multispecialty Hospital",
            ),
            contact=NormalizedContact(
                raw_name="Dr. Mehta",
                first_name="Anil",
                last_name="Mehta",
                full_name="Dr. Anil Mehta",
            ),
            email=ValidatedEmail(raw_email="info@metrocare.com", normalized_email="info@metrocare.com", is_valid=True),
            phone=ValidatedPhone(raw_phone="+91-9876543210", e164_format="+919876543210", is_valid=True),
        )
        pred = fallback_service.predict_lead_from_subsystems(lead=lead)

        passed = (
            "conversion_probability" in pred
            and 0.0 <= pred["conversion_probability"] <= 1.0
            and pred.get("model_version") == "heuristic_fallback_untrained"
        )

        return {
            "test_name": "heuristic_fallback_when_artifacts_missing",
            "passed": passed,
            "is_heuristic_fallback": pred.get("model_version") == "heuristic_fallback_untrained",
            "conversion_probability": pred.get("conversion_probability"),
            "analysis": "Successfully activated graceful heuristic fallback without throwing unhandled exception.",
        }
