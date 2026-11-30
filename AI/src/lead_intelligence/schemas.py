"""Pydantic input/output contracts and schemas for Lead Intelligence.

Provides enterprise-grade schemas with field-level confidence, provenance,
human verification lifecycle, and evidence gap modeling.
"""

from __future__ import annotations
from enum import Enum
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field, EmailStr


class ProvenanceType(str, Enum):
    """Source provenance tracking for extracted or imported lead attributes."""
    DOCUMENT_EXTRACTION = "document_extraction"   # Extracted via LayoutLM document model
    OCR_FALLBACK = "ocr_fallback"                 # Extracted via pure OCR heuristics
    MANUAL_ENTRY = "manual_entry"                 # Entered directly by sales rep or admin
    ENRICHMENT = "enrichment"                     # Enriched via registry / web lookup
    API_IMPORT = "api_import"                     # Ingested via external system/CRM webhook


class VerificationStatus(str, Enum):
    """Human verification status of the field or lead record."""
    UNVERIFIED = "unverified"
    PENDING_REVIEW = "pending_review"
    VERIFIED = "verified"
    REJECTED = "rejected"


class FieldMetadata(BaseModel):
    """Provenance and confidence metadata attached to individual data fields."""
    confidence: float = Field(default=1.0, ge=0.0, le=1.0, description="Field confidence score [0.0, 1.0]")
    provenance: ProvenanceType = Field(default=ProvenanceType.DOCUMENT_EXTRACTION, description="Data origin")
    verification_status: VerificationStatus = Field(default=VerificationStatus.UNVERIFIED, description="Human verification state")
    document_id: Optional[str] = Field(default=None, description="Source document ID if extracted from a document")
    notes: Optional[str] = Field(default=None, description="Optional auditor or reviewer note")


class NormalizedOrganization(BaseModel):
    """Standardized representation of a healthcare institution or organization."""
    raw_name: str
    normalized_name: str = Field(description="Normalized name without legal suffixes or noisy punctuation")
    canonical_name: str = Field(description="Core entity name stripped of branch and city tags")
    organization_type: str = Field(default="Hospital", description="Hospital, Clinic, Research Institute, Pharmacy, Diagnostic Center")
    branch_name: Optional[str] = Field(default=None, description="Detected branch or campus name (e.g., Whitefield, Jayanagar)")
    city: Optional[str] = Field(default=None, description="Standardized city name")
    state: Optional[str] = Field(default=None, description="Standardized state name")
    metadata: FieldMetadata = Field(default_factory=FieldMetadata)


class NormalizedContact(BaseModel):
    """Standardized representation of a Healthcare Professional (HCP) or institutional contact."""
    raw_name: str
    salutation: Optional[str] = Field(default=None, description="Dr., Prof., Mr., Ms.")
    first_name: str
    last_name: str
    full_name: str
    designation: Optional[str] = Field(default=None, description="Standardized role/title (e.g. Head of Oncology)")
    department: Optional[str] = Field(default=None, description="Medical or administrative department (e.g. Oncology, Procurement)")
    metadata: FieldMetadata = Field(default_factory=FieldMetadata)


class ValidatedEmail(BaseModel):
    """Validated corporate or institutional email address."""
    raw_email: str
    normalized_email: Optional[str] = None
    is_valid: bool = False
    domain: Optional[str] = None
    is_free_provider: bool = False
    error_message: Optional[str] = None
    metadata: FieldMetadata = Field(default_factory=FieldMetadata)


class ValidatedPhone(BaseModel):
    """Validated telecommunication number standardized to E.164 format."""
    raw_phone: str
    e164_format: Optional[str] = None
    is_valid: bool = False
    country_code: str = "IN"
    phone_type: str = "mobile"  # mobile, landline, toll_free, unknown
    error_message: Optional[str] = None
    metadata: FieldMetadata = Field(default_factory=FieldMetadata)


class LeadRecord(BaseModel):
    """Canonical lead intelligence representation used across all PharmaLead AI subsystems."""
    lead_id: str
    organization: NormalizedOrganization
    contact: NormalizedContact
    email: ValidatedEmail
    phone: ValidatedPhone
    territory: Optional[str] = Field(default=None, description="Sales territory (e.g., South-KA-BLR, North-DL-NCR)")
    product_interest: List[str] = Field(default_factory=list, description="Target pharmaceutical molecules or therapy areas")
    estimated_budget: Optional[float] = Field(default=None, ge=0.0, description="Estimated deal value in INR")
    notes: Optional[str] = None
    tags: List[str] = Field(default_factory=list)


class DuplicateMatchType(str, Enum):
    """Classification of detected duplicate relationships."""
    EXACT_MATCH = "exact_match"               # Exact email, phone or exact (canonical org + contact)
    FUZZY_MATCH = "fuzzy_match"               # High-similarity typo or alternative spelling
    BRANCH_RELATIONSHIP = "branch_relationship" # Same hospital network but distinct geographical campus
    NO_MATCH = "no_match"


class DuplicateMatch(BaseModel):
    """Result of duplicate comparison against an existing record."""
    match_type: DuplicateMatchType
    matched_lead_id: str
    matched_organization_name: str
    overall_confidence: float = Field(ge=0.0, le=1.0)
    field_similarities: Dict[str, float] = Field(default_factory=dict)
    explanation: str
    is_duplicate: bool = False


class EvidenceGapReport(BaseModel):
    """Comprehensive gap analysis report highlighting missing fields and validation deficit."""
    lead_id: str
    data_completeness_score: float = Field(ge=0.0, le=1.0, description="Percentage of required fields populated")
    missing_critical_fields: List[str] = Field(default_factory=list)
    low_confidence_fields: List[str] = Field(default_factory=list)
    provenance_risks: List[str] = Field(default_factory=list)
    requires_human_verification: bool = False
    recommended_actions: List[str] = Field(default_factory=list)
