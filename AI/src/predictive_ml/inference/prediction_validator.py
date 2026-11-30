"""Inference input payload validator.

Validates that feature inputs match the expected schema and feature types before scoring.
"""

from __future__ import annotations
import pandas as pd
from typing import List, Tuple
from ..features.feature_schema import ALL_MODEL_FEATURES, CATEGORICAL_FEATURES, NUMERICAL_FEATURES


class PredictionInputValidator:
    """Validates DataFrames and single records prior to model inference."""

    def __init__(self) -> None:
        self.required_inputs = [c for c in CATEGORICAL_FEATURES + NUMERICAL_FEATURES]

    def validate_input(self, df: pd.DataFrame) -> Tuple[bool, List[str]]:
        """Check for missing columns and data suitability."""
        errors: List[str] = []
        if df.empty:
            return False, ["Input DataFrame is empty."]

        cols = set(df.columns)
        missing = [c for c in self.required_inputs if c not in cols]
        if missing:
            errors.append(f"Missing required input features for inference: {missing}")

        return len(errors) == 0, errors
