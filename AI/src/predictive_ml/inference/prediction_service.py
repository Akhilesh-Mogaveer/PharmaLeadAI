"""Unified prediction service for lead conversion, ranking, and follow-up outcome scoring.

Provides high-level APIs for scoring leads from Phase 1-5 subsystem outputs
or direct tabular DataFrames, complete with local explanations.
"""

from __future__ import annotations
import pandas as pd
from typing import Dict, List, Optional, Any, Tuple
from pathlib import Path

from ..features.feature_builder import FeatureBuilder, compute_engineered_features
from ..features.feature_schema import LeadFeatureVector
from ..features.feature_validation import FeatureValidator
from ..models.conversion_model import LeadConversionPredictor, ConversionPredictionResult
from ..models.lead_ranker import LeadRanker, RankedLeadItem
from ..models.followup_outcome_model import FollowupOutcomePredictor, FollowupOutcomePrediction
from ..explainability.explainer import ModelExplainer
from .model_loader import ModelArtifactLoader
from .prediction_validator import PredictionInputValidator

from ...lead_intelligence.schemas import LeadRecord
from ...lead_qualification.schemas import LeadQualificationResult
from ...lead_verification.schemas import LeadVerificationResult
from ...inquiry_intelligence.schemas import InquiryAnalysisResult


class LeadPredictionService:
    """Production-grade ML prediction service for PharmaLead AI."""

    def __init__(self, model_dir: Optional[Path] = None) -> None:
        self.loader = ModelArtifactLoader(model_dir=model_dir)
        self.feature_builder = FeatureBuilder()
        self.feature_validator = FeatureValidator()
        self.input_validator = PredictionInputValidator()
        self.ranker = LeadRanker()

    def predict_lead_from_subsystems(
        self,
        lead: LeadRecord,
        qualification_result: Optional[LeadQualificationResult] = None,
        verification_result: Optional[LeadVerificationResult] = None,
        inquiry_analysis: Optional[InquiryAnalysisResult] = None,
        response_delay_hours: float = 24.0,
        num_interactions: int = 2,
        lead_age_days: int = 14,
    ) -> Dict[str, Any]:
        """Convert Phase 1-5 schemas into a feature vector and predict conversion likelihood."""
        vector = self.feature_builder.build_features_from_subsystems(
            lead=lead,
            qualification_result=qualification_result,
            verification_result=verification_result,
            inquiry_analysis=inquiry_analysis,
            response_delay_hours=response_delay_hours,
            num_interactions=num_interactions,
            lead_age_days=lead_age_days,
        )

        _, warnings = self.feature_validator.validate_feature_vector(vector)
        features_df = self.feature_builder.to_dataframe(vector)

        # Check if model is trained and available
        if not self.loader.is_model_available():
            # Graceful rule-informed fallback when models are not yet trained on disk
            qual_score = float(qualification_result.overall_score if qualification_result else 50.0)
            fallback_prob = max(0.05, min(0.95, qual_score / 100.0 * 0.90))
            pred_class = int(fallback_prob >= 0.50)
            return {
                "lead_id": lead.lead_id,
                "conversion_probability": round(fallback_prob, 4),
                "predicted_conversion_class": pred_class,
                "predicted_label": "Likely to Convert" if pred_class == 1 else "Unlikely to Convert",
                "model_version": "heuristic_fallback_untrained",
                "explanation": {
                    "primary_positive_drivers": ["Heuristic estimation based on Phase 2 qualification score."],
                    "primary_negative_drivers": ["ML model artifact not found on disk; run training pipeline."],
                    "sales_rep_plain_language_summary": f"Estimated conversion likelihood: {fallback_prob:.1%}.",
                },
                "data_quality_warnings": warnings + ["Using rule-based fallback because ML model is not serialized."],
            }

        model, preprocessor, meta = self.loader.load_conversion_artifacts()
        predictor = LeadConversionPredictor(
            estimator=model,
            preprocessor=preprocessor,
            model_version=meta.get("model_version", "v1.0.0"),
        )
        pred_res = predictor.predict_single(features_df, lead_id=lead.lead_id, warnings=warnings)

        explainer = ModelExplainer(model=model, preprocessor=preprocessor)
        local_exp = explainer.explain_single_prediction(features_df.iloc[0], pred_res.conversion_probability)

        return {
            "lead_id": lead.lead_id,
            "conversion_probability": pred_res.conversion_probability,
            "predicted_conversion_class": pred_res.predicted_conversion_class,
            "predicted_label": pred_res.predicted_label,
            "model_version": pred_res.model_version,
            "confidence_interval_95": pred_res.confidence_interval_95,
            "explanation": local_exp,
            "data_quality_warnings": pred_res.data_quality_warnings,
        }

    def predict_batch(self, df: pd.DataFrame) -> List[ConversionPredictionResult]:
        """Score an entire DataFrame of lead records."""
        is_valid, errors = self.input_validator.validate_input(df)
        if not is_valid:
            raise ValueError(f"Batch prediction input validation failed: {errors}")

        df_eng = compute_engineered_features(df)
        model, preprocessor, meta = self.loader.load_conversion_artifacts()
        predictor = LeadConversionPredictor(
            estimator=model,
            preprocessor=preprocessor,
            model_version=meta.get("model_version", "v1.0.0"),
        )
        return predictor.predict_batch(df_eng)

    def rank_batch_leads(self, df: pd.DataFrame) -> List[RankedLeadItem]:
        """Rank a batch of leads based on commercial opportunity score."""
        predictions = self.predict_batch(df)
        df_eng = compute_engineered_features(df)
        return self.ranker.rank_leads(df_eng, predictions)
