"""Feature engineering and schema specifications for predictive lead machine learning."""

from .feature_schema import (
    CATEGORICAL_FEATURES,
    NUMERICAL_FEATURES,
    ENGINEERED_FEATURES,
    ALL_MODEL_FEATURES,
    LeadFeatureVector,
)
from .feature_builder import (
    FeatureBuilder,
    compute_engineered_features,
    create_preprocessor_pipeline,
    INTENT_STRENGTH_MAP,
    REGION_MAPPING,
)
from .feature_validation import FeatureValidator, FeatureValidationError

__all__ = [
    "CATEGORICAL_FEATURES",
    "NUMERICAL_FEATURES",
    "ENGINEERED_FEATURES",
    "ALL_MODEL_FEATURES",
    "LeadFeatureVector",
    "FeatureBuilder",
    "compute_engineered_features",
    "create_preprocessor_pipeline",
    "INTENT_STRENGTH_MAP",
    "REGION_MAPPING",
    "FeatureValidator",
    "FeatureValidationError",
]
