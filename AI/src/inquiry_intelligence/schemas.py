"""Pydantic schemas for NLP-based inquiry intelligence and customer requirement parsing.

Defines data contracts for intent classification, business entity extraction,
multi-item customer requirements, and inquiry classification.
"""

from __future__ import annotations
from enum import Enum
from typing import Dict, List, Optional, Any
from pydantic import BaseModel, Field


class InquiryIntent(str, Enum):
    """Business intent categories for pharmaceutical B2B inquiries."""
    PRODUCT_INQUIRY = "product_inquiry"
    PURCHASE_INTENT = "purchase_intent"
    PRICING_REQUEST = "pricing_request"
    DEMO_REQUEST = "demo_request"
    TECHNICAL_SUPPORT = "technical_support"
    DISTRIBUTOR_PARTNERSHIP = "distributor_partnership"
    BULK_PROCUREMENT = "bulk_procurement"
    TENDER_RFQ = "tender_rfq"
    GENERAL_INFORMATION = "general_information"
    FOLLOWUP_RESPONSE = "followup_response"


class IntentClassificationResult(BaseModel):
    """Result of multi-intent NLP classification."""
    primary_intent: InquiryIntent
    secondary_intents: List[InquiryIntent] = Field(default_factory=list)
    confidence: float = Field(ge=0.0, le=1.0)
    supporting_snippets: List[str] = Field(default_factory=list)
    method: str = "hybrid_pattern_and_semantic"


class ExtractedInquiryEntity(BaseModel):
    """Individual extracted business entity from inquiry text."""
    entity_type: str  # organization, hospital, diagnostic_lab, location, product, quantity, budget, contact, email, phone, timeline
    raw_text: str
    normalized_value: Any
    confidence: float = Field(default=0.85, ge=0.0, le=1.0)
    provenance: str = "nlp_rule_and_dictionary"


class CustomerRequirement(BaseModel):
    """Structured interpretation of customer requirements."""
    item_description: str
    quantity: Optional[int] = None
    product_category: Optional[str] = None
    organization_type: Optional[str] = None
    location: Optional[str] = None
    intent: InquiryIntent = InquiryIntent.PURCHASE_INTENT
    requested_deliverables: List[str] = Field(default_factory=list)  # e.g., ["pricing", "specifications", "demo", "sample", "regulatory_dossier"]
    urgency: str = "unknown"  # low, medium, high, urgent, unknown (explicit evidence only)
    timeline: Optional[str] = None
    notes: Optional[str] = None


class InquiryClassificationResult(BaseModel):
    """High-level business classification of the customer inquiry."""
    business_category: str  # Hospital Formulary, Private Clinic Sourcing, Diagnostic Lab Supply, Distributor Partnership, Tender Notice, General
    target_products: List[str] = Field(default_factory=list)
    urgency_level: str = "unknown"  # low, medium, high, urgent, unknown
    inferred_attributes: Dict[str, Any] = Field(default_factory=dict)
    explicit_attributes: Dict[str, Any] = Field(default_factory=dict)
    recommended_sales_action: str


class InquiryAnalysisResult(BaseModel):
    """Consolidated inquiry intelligence analysis payload."""
    inquiry_id: str
    raw_text: str
    cleaned_text: str
    intent_result: IntentClassificationResult
    entities: List[ExtractedInquiryEntity] = Field(default_factory=list)
    requirements: List[CustomerRequirement] = Field(default_factory=list)
    classification: InquiryClassificationResult
    missing_fields: List[str] = Field(default_factory=list)
