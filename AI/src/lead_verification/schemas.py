"""Pydantic contracts and schemas for Lead Verification Intelligence.

Provides rigorous data structures for evidence modeling, source provenance,
multi-source conflict detection, dimensional trust scoring, and verification lifecycle.
"""

from __future__ import annotations
from datetime import datetime, timezone
from enum import Enum
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field, model_validator


class SourceCategory(str, Enum):
    """Categorical classification of the information origin."""
    USER_SUBMISSION = "user_submission"           # Direct self-reported form entry
    DOCUMENT_EXTRACTION = "document_extraction"   # Extracted from uploaded tender/card/order
    INTERNAL_CRM = "internal_crm"                 # Existing approved database record
    OFFICIAL_REGISTRY = "official_registry"       # Government/statutory healthcare portal
    THIRD_PARTY_VERIFIER = "third_party_verifier" # Authoritative verification vendor


class VerificationMethod(str, Enum):
    """Technique employed to gather and evaluate evidence."""
    SYNTACTIC_CHECK = "syntactic_check"
    DOMAIN_MATCHING = "domain_matching"
    DOCUMENT_OCR_EXTRACTION = "document_ocr_extraction"
    REGISTRY_LOOKUP = "registry_lookup"
    CROSS_RECORD_CORRELATION = "cross_record_correlation"
    MANUAL_AUDIT = "manual_audit"


class EvidenceNature(str, Enum):
    """Whether the evidence supports or contradicts the claimed lead attribute."""
    SUPPORTING = "supporting"
    CONTRADICTING = "contradicting"
    NEUTRAL_INSUFFICIENT = "neutral_insufficient"


class VerificationStatus(str, Enum):
    """Standardized verification status for records, organizations, and contacts."""
    VERIFIED = "verified"
    PARTIALLY_VERIFIED = "partially_verified"
    UNVERIFIED = "unverified"
    INVALID = "invalid"
    CONFLICTING = "conflicting"
    PENDING_REVIEW = "pending_review"


class ConflictSeverity(str, Enum):
    """Impact severity of detected data discrepancies."""
    CRITICAL = "critical"   # Blocks outreach; severe identity or affiliation clash
    WARNING = "warning"     # Material discrepancy requiring clarification
    INFO = "info"           # Minor typographical or branch naming variant


class EvidenceRecord(BaseModel):
    """Atomic evidence item supporting or refuting a lead attribute."""
    evidence_id: str
    field_name: str
    source_name: str
    source_category: SourceCategory
    source_url: Optional[str] = None
    extracted_value: Any
    verification_method: VerificationMethod
    confidence: float = Field(ge=0.0, le=1.0, description="Confidence in the evidence [0.0, 1.0]")
    evidence_nature: EvidenceNature
    timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    notes: Optional[str] = None


class DataConflict(BaseModel):
    """Formal representation of conflicting values observed across sources."""
    conflict_id: str
    field_name: str
    observed_values: Dict[str, Any] = Field(description="Map of source_name to observed value")
    severity: ConflictSeverity
    explanation: str
    suggested_resolution: str
    requires_human_review: bool = True


class TrustCategory(str, Enum):
    """Categorical assessment of factual information reliability."""
    HIGH_TRUST = "High Trust"
    MODERATE_TRUST = "Moderate Trust"
    LOW_TRUST = "Low Trust"
    INSUFFICIENT_EVIDENCE = "Insufficient Evidence"


class TrustWeightsConfig(BaseModel):
    """Configurable weights for the multi-dimensional trust assessment engine."""
    organization_identity_evidence: float = Field(default=25.0, ge=0.0, le=100.0)
    contact_reliability: float = Field(default=20.0, ge=0.0, le=100.0)
    domain_alignment: float = Field(default=15.0, ge=0.0, le=100.0)
    location_consistency: float = Field(default=10.0, ge=0.0, le=100.0)
    evidence_quality: float = Field(default=15.0, ge=0.0, le=100.0)
    information_consistency: float = Field(default=15.0, ge=0.0, le=100.0)

    @model_validator(mode="after")
    def validate_weights_total(self) -> TrustWeightsConfig:
        total = (
            self.organization_identity_evidence
            + self.contact_reliability
            + self.domain_alignment
            + self.location_consistency
            + self.evidence_quality
            + self.information_consistency
        )
        if abs(total - 100.0) > 0.01:
            raise ValueError(f"Trust weights must sum to 100.0; currently sum to {total:.2f}")
        return self


class TrustThresholdsConfig(BaseModel):
    """Configurable cut-off thresholds for classifying trust levels."""
    high_threshold: float = Field(default=75.0, ge=0.0, le=100.0)
    moderate_threshold: float = Field(default=50.0, ge=0.0, le=100.0)
    insufficient_evidence_completeness_threshold: float = Field(
        default=0.40, ge=0.0, le=1.0, description="Completeness score below which lead is categorized as Insufficient Evidence"
    )

    @model_validator(mode="after")
    def validate_thresholds(self) -> TrustThresholdsConfig:
        if self.high_threshold <= self.moderate_threshold:
            raise ValueError(
                f"high_threshold ({self.high_threshold}) must be strictly greater than moderate_threshold ({self.moderate_threshold})"
            )
        return self


class TrustDimensionScore(BaseModel):
    """Granular explainable breakdown for an individual trust dimension."""
    dimension_name: str
    raw_score: float = Field(ge=0.0, le=100.0)
    weight: float = Field(ge=0.0, le=100.0)
    weighted_contribution: float = Field(ge=0.0, le=100.0)
    supporting_evidence: List[str] = Field(default_factory=list)
    contradicting_evidence: List[str] = Field(default_factory=list)
    missing_evidence: List[str] = Field(default_factory=list)
    explanation: str


class OrganizationVerificationResult(BaseModel):
    """Detailed verification outcome for the healthcare organization."""
    status: VerificationStatus
    is_identified_entity: bool
    canonical_match: str
    institution_type_supported: bool
    branch_parent_aligned: bool
    evidence_count: int
    notes: List[str] = Field(default_factory=list)


class ContactVerificationResult(BaseModel):
    """Detailed verification outcome for the institutional HCP / procurement contact."""
    status: VerificationStatus
    email_valid: bool
    email_domain_aligned: bool
    is_free_email: bool
    phone_valid: bool
    role_appropriate: bool
    evidence_count: int
    notes: List[str] = Field(default_factory=list)


class LeadVerificationResult(BaseModel):
    """Complete, explainable lead verification intelligence evaluation."""
    lead_id: str
    overall_trust_score: float = Field(ge=0.0, le=100.0)
    trust_category: TrustCategory
    overall_verification_status: VerificationStatus
    organization_verification: OrganizationVerificationResult
    contact_verification: ContactVerificationResult
    dimension_scores: Dict[str, TrustDimensionScore]
    conflicts: List[DataConflict] = Field(default_factory=list)
    evidence_chain: List[EvidenceRecord] = Field(default_factory=list)
    requires_human_review: bool = False
    recommended_actions: List[str] = Field(default_factory=list)
