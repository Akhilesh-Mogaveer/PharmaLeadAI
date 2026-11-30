"""Inquiry Intelligence Service orchestrator.

Coordinates text preprocessing, multi-intent classification, business entity extraction,
customer requirement parsing, and commercial categorization.
"""

from __future__ import annotations
import uuid
from typing import Optional, List, Dict, Any

from .schemas import (
    InquiryAnalysisResult,
    InquiryIntent,
    ExtractedInquiryEntity,
    CustomerRequirement,
    InquiryClassificationResult,
)
from .text_preprocessor import clean_inquiry_text
from .intent_classifier import InquiryIntentClassifier
from .entity_extractor import InquiryEntityExtractor
from .requirement_extractor import CustomerRequirementExtractor
from .product_interest_analyzer import ProductInterestAnalyzer
from .inquiry_classifier import InquiryClassifier


class InquiryIntelligenceService:
    """End-to-end service for analyzing incoming pharmaceutical customer inquiries."""

    def __init__(self) -> None:
        self.intent_classifier = InquiryIntentClassifier()
        self.entity_extractor = InquiryEntityExtractor()
        self.requirement_extractor = CustomerRequirementExtractor()
        self.interest_analyzer = ProductInterestAnalyzer()
        self.inquiry_classifier = InquiryClassifier()

    def analyze_inquiry(
        self,
        raw_text: str,
        inquiry_id: Optional[str] = None,
    ) -> InquiryAnalysisResult:
        """Process unstructured inquiry text into structured commercial intelligence."""
        assigned_id = inquiry_id or f"INQ-{uuid.uuid4().hex[:8].upper()}"

        # 1. Text Preprocessing
        cleaned_text = clean_inquiry_text(raw_text)

        # 2. Multi-Intent Classification
        intent_result = self.intent_classifier.classify_intent(cleaned_text)

        # 3. Entity Extraction
        entities = self.entity_extractor.extract_entities(cleaned_text)

        # 4. Customer Requirement Parsing
        requirements = self.requirement_extractor.extract_requirements(
            text=cleaned_text,
            entities=entities,
            intent=intent_result.primary_intent,
        )

        # 5. Product Interest & Therapeutic Alignment
        interest_info = self.interest_analyzer.analyze_interests(cleaned_text, entities)

        # 6. Commercial Categorization & Action Recommendation
        classification = self.inquiry_classifier.classify_inquiry(
            intent_result=intent_result,
            entities=entities,
            requirements=requirements,
            raw_text=cleaned_text,
        )

        # 7. Identify Missing Commercial Fields
        entity_types = {e.entity_type for e in entities}
        missing_fields: List[str] = []
        if "organization" not in entity_types and "organization_type" not in entity_types:
            missing_fields.append("organization_name")
        if "contact" not in entity_types:
            missing_fields.append("contact_person")
        if "email" not in entity_types and "phone" not in entity_types:
            missing_fields.append("direct_contact_channel (email or phone)")
        if "location" not in entity_types:
            missing_fields.append("delivery_location_or_city")

        return InquiryAnalysisResult(
            inquiry_id=assigned_id,
            raw_text=raw_text,
            cleaned_text=cleaned_text,
            intent_result=intent_result,
            entities=entities,
            requirements=requirements,
            classification=classification,
            missing_fields=missing_fields,
        )
