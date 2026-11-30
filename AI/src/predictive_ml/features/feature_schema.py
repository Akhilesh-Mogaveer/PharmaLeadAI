"""Feature schema definitions and column specifications for predictive lead ML.

Defines input feature vectors, categorical and numerical groupings,
and engineered feature transformation definitions.
"""

from __future__ import annotations
from typing import Dict, List, Optional, Any
from pydantic import BaseModel, Field


CATEGORICAL_FEATURES = [
    "organization_type",
    "product_category",
    "geographic_region",
    "purchase_intent",
    "inquiry_type",
]

NUMERICAL_FEATURES = [
    "requested_quantity",
    "budget_inr",
    "engagement_score",
    "response_delay_hours",
    "num_interactions",
    "verification_trust_score",
    "qualification_score",
    "missing_fields_count",
    "has_decision_maker",
    "has_valid_email",
    "has_valid_phone",
    "lead_age_days",
]

ENGINEERED_FEATURES = [
    "budget_log",
    "interaction_velocity",
    "intent_strength",
    "contact_completeness",
    "commercial_alignment_composite",
]

ALL_MODEL_FEATURES = CATEGORICAL_FEATURES + NUMERICAL_FEATURES + ENGINEERED_FEATURES


class LeadFeatureVector(BaseModel):
    """Normalized feature vector representation of a single commercial lead."""
    lead_id: str
    organization_type: str = "Multispecialty Hospital"
    product_category: str = "Oncology"
    geographic_region: str = "South"
    purchase_intent: str = "product_inquiry"
    inquiry_type: str = "email"
    requested_quantity: int = Field(default=10, ge=1)
    budget_inr: float = Field(default=350000.0, ge=0.0)
    engagement_score: float = Field(default=50.0, ge=0.0, le=100.0)
    response_delay_hours: float = Field(default=24.0, ge=0.0)
    num_interactions: int = Field(default=2, ge=1)
    verification_trust_score: float = Field(default=50.0, ge=0.0, le=100.0)
    qualification_score: float = Field(default=50.0, ge=0.0, le=100.0)
    missing_fields_count: int = Field(default=0, ge=0)
    has_decision_maker: int = Field(default=1, ge=0, le=1)
    has_valid_email: int = Field(default=1, ge=0, le=1)
    has_valid_phone: int = Field(default=1, ge=0, le=1)
    lead_age_days: int = Field(default=14, ge=1)

    # Engineered attributes (optional at raw input, computed during build)
    budget_log: Optional[float] = None
    interaction_velocity: Optional[float] = None
    intent_strength: Optional[float] = None
    contact_completeness: Optional[float] = None
    commercial_alignment_composite: Optional[float] = None
