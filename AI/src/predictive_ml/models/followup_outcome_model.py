"""Model C: Follow-up Action Outcome Predictor.

Estimates the probability distribution over prospective customer response outcomes
(positive_response, no_response, negative_response) following a sales follow-up touchpoint.
"""

from __future__ import annotations
import datetime
from typing import Dict, List, Optional, Any
import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator
from pydantic import BaseModel, Field


FOLLOWUP_CLASSES = ["positive_response", "no_response", "negative_response"]


class FollowupOutcomePrediction(BaseModel):
    """Predicted outcome distribution for a commercial sales follow-up."""
    lead_id: str
    predicted_outcome: str  # positive_response, no_response, negative_response
    positive_response_probability: float = Field(ge=0.0, le=1.0)
    no_response_probability: float = Field(ge=0.0, le=1.0)
    negative_response_probability: float = Field(ge=0.0, le=1.0)
    model_version: str
    prediction_timestamp: str
    recommended_strategy: str


class FollowupOutcomePredictor:
    """Estimates follow-up response probabilities using a trained multiclass classifier."""

    def __init__(
        self,
        estimator: Optional[BaseEstimator] = None,
        preprocessor: Optional[Any] = None,
        model_version: str = "v1.0.0",
    ) -> None:
        self.estimator = estimator
        self.preprocessor = preprocessor
        self.model_version = model_version
        self.classes = FOLLOWUP_CLASSES

    def predict_outcome(
        self,
        features_df: pd.DataFrame,
        lead_id: str = "LEAD-001",
    ) -> FollowupOutcomePrediction:
        """Predict the follow-up outcome distribution for a single lead."""
        if self.estimator is None or self.preprocessor is None:
            raise RuntimeError("Followup model or preprocessor is not loaded.")

        X_trans = self.preprocessor.transform(features_df)
        probs = self.estimator.predict_proba(X_trans)[0]

        # Map to class order
        classes_in_model = list(self.estimator.classes_)
        prob_map: Dict[str, float] = {}
        for c, p in zip(classes_in_model, probs):
            prob_map[str(c)] = float(p)

        p_pos = prob_map.get("positive_response", 0.33)
        p_none = prob_map.get("no_response", 0.33)
        p_neg = prob_map.get("negative_response", 0.33)

        pred_class = max(prob_map.items(), key=lambda x: x[1])[0]

        if pred_class == "positive_response":
            strategy = "High response likelihood: proceed with direct email quotation or product specialist call."
        elif pred_class == "no_response":
            strategy = "Elevated risk of disengagement: utilize multi-channel touchpoint (phone + calendar invite) or escalate."
        else:
            strategy = "Negative response risk: review missing requirements and re-evaluate account fit before contacting."

        return FollowupOutcomePrediction(
            lead_id=lead_id,
            predicted_outcome=pred_class,
            positive_response_probability=round(p_pos, 4),
            no_response_probability=round(p_none, 4),
            negative_response_probability=round(p_neg, 4),
            model_version=self.model_version,
            prediction_timestamp=datetime.datetime.now(datetime.timezone.utc).isoformat(),
            recommended_strategy=strategy,
        )
