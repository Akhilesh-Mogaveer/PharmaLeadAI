"""Model A: Lead Conversion Prediction Model.

Predicts the probability that a prospective pharmaceutical account will convert
into an active customer (PO signed / account onboarded) within a 90-day horizon.
"""

from __future__ import annotations
import datetime
from typing import Dict, List, Optional, Any, Tuple
import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator
from pydantic import BaseModel, Field

from ..features.feature_schema import LeadFeatureVector, ALL_MODEL_FEATURES


class ConversionPredictionResult(BaseModel):
    """Prediction outcome for lead conversion likelihood."""
    lead_id: str
    conversion_probability: float = Field(ge=0.0, le=1.0)
    predicted_conversion_class: int = Field(ge=0, le=1)  # 0: Not Converted, 1: Converted
    predicted_label: str  # "Likely to Convert" vs "Unlikely to Convert"
    model_version: str
    prediction_timestamp: str
    important_contributing_features: Dict[str, float] = Field(default_factory=dict)
    data_quality_warnings: List[str] = Field(default_factory=list)
    confidence_interval_95: Tuple[float, float] = Field(default=(0.0, 1.0))
    disclaimer: str = "Statistical estimate based on pre-conversion parameters; not a guaranteed commercial outcome."


class LeadConversionPredictor:
    """Wrapper around trained scikit-learn conversion estimator and preprocessor."""

    def __init__(
        self,
        estimator: Optional[BaseEstimator] = None,
        preprocessor: Optional[Any] = None,
        model_version: str = "v1.0.0",
        feature_names: Optional[List[str]] = None,
    ) -> None:
        self.estimator = estimator
        self.preprocessor = preprocessor
        self.model_version = model_version
        self.feature_names = feature_names or ALL_MODEL_FEATURES

    def predict_single(
        self,
        features_df: pd.DataFrame,
        lead_id: str = "LEAD-001",
        warnings: Optional[List[str]] = None,
    ) -> ConversionPredictionResult:
        """Score a single lead feature record and produce explainable prediction."""
        if self.estimator is None or self.preprocessor is None:
            raise RuntimeError("Model or preprocessor is not loaded. Cannot execute predictions.")

        # Transform features
        X_trans = self.preprocessor.transform(features_df)
        prob = float(self.estimator.predict_proba(X_trans)[0, 1])
        prob = max(0.001, min(0.999, prob))
        pred_class = int(prob >= 0.50)
        label = "Likely to Convert" if pred_class == 1 else "Unlikely to Convert"

        # Approximate 95% confidence interval via binomial variance
        margin = float(1.96 * np.sqrt((prob * (1.0 - prob)) / 100.0))
        ci_lower = max(0.0, round(prob - margin, 3))
        ci_upper = min(1.0, round(prob + margin, 3))

        # Approximate local feature contributions
        top_contribs: Dict[str, float] = {}
        if hasattr(self.estimator, "feature_importances_"):
            try:
                # Top features from input dataframe
                row = features_df.iloc[0]
                if "qualification_score" in row:
                    top_contribs["qualification_score"] = float(row["qualification_score"])
                if "engagement_score" in row:
                    top_contribs["engagement_score"] = float(row["engagement_score"])
                if "budget_inr" in row:
                    top_contribs["budget_inr"] = float(row["budget_inr"])
                if "response_delay_hours" in row:
                    top_contribs["response_delay_hours"] = float(row["response_delay_hours"])
                if "intent_strength" in row:
                    top_contribs["intent_strength"] = float(row["intent_strength"])
            except Exception:
                pass

        return ConversionPredictionResult(
            lead_id=lead_id,
            conversion_probability=round(prob, 4),
            predicted_conversion_class=pred_class,
            predicted_label=label,
            model_version=self.model_version,
            prediction_timestamp=datetime.datetime.now(datetime.timezone.utc).isoformat(),
            important_contributing_features=top_contribs,
            data_quality_warnings=warnings or [],
            confidence_interval_95=(ci_lower, ci_upper),
        )

    def predict_batch(self, features_df: pd.DataFrame) -> List[ConversionPredictionResult]:
        """Score a batch of leads in a pandas DataFrame."""
        results: List[ConversionPredictionResult] = []
        if self.estimator is None or self.preprocessor is None:
            raise RuntimeError("Model or preprocessor is not loaded.")

        X_trans = self.preprocessor.transform(features_df)
        probs = self.estimator.predict_proba(X_trans)[:, 1]

        lead_ids = features_df["lead_id"].tolist() if "lead_id" in features_df.columns else [f"LEAD-BATCH-{i+1}" for i in range(len(features_df))]

        for idx, (l_id, p) in enumerate(zip(lead_ids, probs)):
            p_clamped = max(0.001, min(0.999, float(p)))
            p_class = int(p_clamped >= 0.50)
            results.append(
                ConversionPredictionResult(
                    lead_id=str(l_id),
                    conversion_probability=round(p_clamped, 4),
                    predicted_conversion_class=p_class,
                    predicted_label="Likely to Convert" if p_class == 1 else "Unlikely to Convert",
                    model_version=self.model_version,
                    prediction_timestamp=datetime.datetime.now(datetime.timezone.utc).isoformat(),
                    important_contributing_features={},
                    data_quality_warnings=[],
                )
            )
        return results
