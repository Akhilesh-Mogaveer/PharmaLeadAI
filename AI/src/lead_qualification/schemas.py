"""Pydantic data schemas and configuration models for Lead Qualification.

Provides structured contracts for explainable weighted scoring, factor breakdowns,
configurable priority thresholds, and prescriptive action recommendations.
"""

from __future__ import annotations
from enum import Enum
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field, field_validator, model_validator

from ..lead_intelligence.schemas import LeadRecord, EvidenceGapReport


class PriorityCategory(str, Enum):
    """Categorical classification of commercial priority."""
    HIGH = "High Priority"
    MEDIUM = "Medium Priority"
    LOW = "Low Priority"


class ScoringWeightsConfig(BaseModel):
    """Configurable weights for the multi-factor qualification engine.
    
    Weights must be non-negative and total 100.0%.
    """
    organization_relevance: float = Field(default=20.0, ge=0.0, le=100.0, description="Organization type and institutional fit")
    product_relevance: float = Field(default=20.0, ge=0.0, le=100.0, description="Portfolio alignment with target products")
    purchase_intent: float = Field(default=20.0, ge=0.0, le=100.0, description="Buying intent, timeline and procurement readiness")
    engagement: float = Field(default=15.0, ge=0.0, le=100.0, description="Depth and channel of HCP/institutional interactions")
    business_potential: float = Field(default=15.0, ge=0.0, le=100.0, description="Estimated deal value or commercial size in INR")
    geographic_fit: float = Field(default=10.0, ge=0.0, le=100.0, description="Territory alignment with key pharma clusters")

    @model_validator(mode="after")
    def validate_weights_total(self) -> ScoringWeightsConfig:
        total = (
            self.organization_relevance
            + self.product_relevance
            + self.purchase_intent
            + self.engagement
            + self.business_potential
            + self.geographic_fit
        )
        if abs(total - 100.0) > 0.01:
            raise ValueError(f"Scoring weights must sum to 100.0; currently sum to {total:.2f}")
        return self


class PriorityThresholdsConfig(BaseModel):
    """Configurable cut-off thresholds for classifying leads into priority categories."""
    high_threshold: float = Field(default=75.0, ge=0.0, le=100.0, description="Minimum score for High Priority")
    medium_threshold: float = Field(default=50.0, ge=0.0, le=100.0, description="Minimum score for Medium Priority")

    @model_validator(mode="after")
    def validate_threshold_ordering(self) -> PriorityThresholdsConfig:
        if self.high_threshold <= self.medium_threshold:
            raise ValueError(
                f"high_threshold ({self.high_threshold}) must be strictly greater than medium_threshold ({self.medium_threshold})"
            )
        return self


class QualificationContext(BaseModel):
    """Optional contextual interaction data supplementing the base LeadRecord."""
    purchase_intent: Optional[str] = Field(default=None, description="e.g. Immediate Tender / Evaluation, Quarterly Budget, General Inquiry")
    engagement_type: Optional[str] = Field(default=None, description="e.g. Medical Congress In-Person Meeting, Product Demo Request, Webinar, Inbound Web Form, Cold Import")
    urgency: Optional[str] = Field(default=None, description="Immediate (< 30 days), Short-Term (1-3 months), Long-Term (6+ months)")
    decision_maker_identified: Optional[bool] = Field(default=None, description="True if contact is verified formulary committee or procurement head")
    tender_notice_reference: Optional[str] = Field(default=None, description="Government or institutional tender reference ID")
    target_products: List[str] = Field(default_factory=list, description="Target molecules, therapy areas, or diagnostic kits")
    estimated_budget_inr: Optional[float] = Field(default=None, ge=0.0, description="Explicit commercial estimate in INR")
    existing_relationship: Optional[bool] = Field(default=None, description="Prior commercial vendor status with institution")
    conflicting_data_notes: Optional[str] = Field(default=None, description="Notes indicating discrepancies in address, phone, or affiliation")


class FactorScore(BaseModel):
    """Granular explainable breakdown for an individual scoring dimension."""
    factor_name: str
    raw_score: float = Field(ge=0.0, le=100.0, description="Dimension score [0.0, 100.0]")
    weight: float = Field(ge=0.0, le=100.0, description="Configured weight percentage")
    weighted_contribution: float = Field(ge=0.0, le=100.0, description="Points contributed to total score (raw_score * weight / 100)")
    status: str = Field(description="High Fit, Moderate Fit, Low Fit, or Unknown / Insufficient Evidence")
    positive_reasons: List[str] = Field(default_factory=list, description="Positive empirical justifications")
    negative_or_missing_evidence: List[str] = Field(default_factory=list, description="Factual missing attributes or negative constraints")
    confidence: float = Field(default=1.0, ge=0.0, le=1.0, description="Confidence in the data underlying this factor")


class LeadQualificationResult(BaseModel):
    """Comprehensive, fully explainable lead qualification output."""
    lead_id: str
    overall_score: float = Field(ge=0.0, le=100.0, description="Composite weighted priority score [0.0, 100.0]")
    priority_category: PriorityCategory = Field(description="High, Medium, or Low priority")
    factors: Dict[str, FactorScore] = Field(description="Individual factor breakdowns")
    all_positive_reasons: List[str] = Field(default_factory=list, description="Consolidated positive scoring evidence")
    all_negative_or_missing_evidence: List[str] = Field(default_factory=list, description="Consolidated missing or negative evidence")
    missing_critical_fields: List[str] = Field(default_factory=list, description="Critical fields absent from input data")
    data_confidence_score: float = Field(ge=0.0, le=1.0, description="Separate measure of data certainty, completeness and OCR clarity")
    requires_human_verification: bool = Field(default=False, description="True if verification is mandated before sales outreach")
    recommended_actions: List[str] = Field(default_factory=list, description="Actionable next steps based on scoring results")
