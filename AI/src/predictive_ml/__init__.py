"""PharmaLead AI — Predictive Machine Learning & Lead Intelligence (Phase 6).

Exposes predictive services for lead conversion probability estimation,
commercial lead ranking, follow-up outcome forecasting, and explainability.
"""

from .data.dataset_generator import generate_synthetic_lead_dataset
from .data.dataset_validator import DatasetValidator, ValidationReport
from .features.feature_schema import LeadFeatureVector, ALL_MODEL_FEATURES
from .features.feature_builder import FeatureBuilder, compute_engineered_features
from .features.feature_validation import FeatureValidator
from .models.conversion_model import LeadConversionPredictor, ConversionPredictionResult
from .models.lead_ranker import LeadRanker, RankedLeadItem
from .models.followup_outcome_model import FollowupOutcomePredictor, FollowupOutcomePrediction
from .explainability.explainer import ModelExplainer
from .inference.model_loader import ModelArtifactLoader
from .inference.prediction_service import LeadPredictionService
from .training.train import run_training_pipeline

__all__ = [
    "generate_synthetic_lead_dataset",
    "DatasetValidator",
    "ValidationReport",
    "LeadFeatureVector",
    "ALL_MODEL_FEATURES",
    "FeatureBuilder",
    "compute_engineered_features",
    "FeatureValidator",
    "LeadConversionPredictor",
    "ConversionPredictionResult",
    "LeadRanker",
    "RankedLeadItem",
    "FollowupOutcomePredictor",
    "FollowupOutcomePrediction",
    "ModelExplainer",
    "ModelArtifactLoader",
    "LeadPredictionService",
    "run_training_pipeline",
]
