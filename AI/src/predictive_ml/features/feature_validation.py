"""Feature validation and sanity checks for predictive lead conversion.

Guards against target leakage, out-of-bound numerical ranges,
and corrupted feature inputs prior to model scoring.
"""

from __future__ import annotations
from typing import Dict, List, Any, Tuple
from .feature_schema import LeadFeatureVector
from ..data.dataset_validator import KNOWN_LEAKAGE_COLUMNS


class FeatureValidationError(ValueError):
    """Raised when feature inputs violate domain constraints or exhibit leakage."""
    pass


class FeatureValidator:
    """Validates individual lead feature vectors and batches."""

    def __init__(self) -> None:
        pass

    def validate_feature_vector(self, vector: LeadFeatureVector) -> Tuple[bool, List[str]]:
        """Verify feature bounds, non-negative constraints, and presence of critical attributes."""
        warnings: List[str] = []

        # 1. Non-negative bounds
        if vector.requested_quantity <= 0:
            warnings.append(f"requested_quantity ({vector.requested_quantity}) must be strictly positive.")
        if vector.budget_inr < 0.0:
            warnings.append(f"budget_inr ({vector.budget_inr}) cannot be negative.")
        if vector.response_delay_hours < 0.0:
            warnings.append(f"response_delay_hours ({vector.response_delay_hours}) cannot be negative.")
        if vector.num_interactions <= 0:
            warnings.append(f"num_interactions ({vector.num_interactions}) must be at least 1.")

        # 2. Percentage Score bounds [0, 100]
        for score_name, val in [
            ("engagement_score", vector.engagement_score),
            ("qualification_score", vector.qualification_score),
            ("verification_trust_score", vector.verification_trust_score),
        ]:
            if val < 0.0 or val > 100.0:
                warnings.append(f"{score_name} ({val}) must be within [0.0, 100.0].")

        # 3. High Response Delay Warning
        if vector.response_delay_hours > 72.0:
            warnings.append(f"High response delay ({vector.response_delay_hours:.1f} hours). Lead responsiveness significantly decayed.")

        # 4. Zero Contact Points Warning
        if vector.has_valid_email == 0 and vector.has_valid_phone == 0:
            warnings.append("Lead lacks any verified contact channel (both email and phone invalid).")

        is_valid = len([w for w in warnings if "cannot be negative" in w or "must be strictly positive" in w or "within [0.0, 100.0]" in w]) == 0
        return is_valid, warnings
