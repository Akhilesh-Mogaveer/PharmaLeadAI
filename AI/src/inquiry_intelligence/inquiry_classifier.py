"""Inquiry classification module.

Classifies customer inquiries into high-level business categories, assesses urgency,
distinguishes explicit vs inferred attributes, and recommends initial sales actions.
"""

from __future__ import annotations
from typing import Dict, List, Any, Optional

from .schemas import (
    InquiryIntent,
    InquiryClassificationResult,
    IntentClassificationResult,
    ExtractedInquiryEntity,
    CustomerRequirement,
)


class InquiryClassifier:
    """Classifies inquiries into commercial segments while separating explicit and inferred data."""

    def __init__(self) -> None:
        pass

    def classify_inquiry(
        self,
        intent_result: IntentClassificationResult,
        entities: List[ExtractedInquiryEntity],
        requirements: List[CustomerRequirement],
        raw_text: str,
    ) -> InquiryClassificationResult:
        """Derive business category, urgency level, and explicit vs inferred attributes."""
        explicit_attrs: Dict[str, Any] = {}
        inferred_attrs: Dict[str, Any] = {}

        # 1. Populate Explicit Attributes (Directly Mentioned)
        for ent in entities:
            if ent.entity_type in ("product", "quantity", "location", "email", "phone", "contact", "budget", "timeline"):
                explicit_attrs[ent.entity_type] = ent.normalized_value

        for req in requirements:
            if req.requested_deliverables:
                explicit_attrs["requested_deliverables"] = req.requested_deliverables
            if req.urgency != "unknown":
                explicit_attrs["stated_urgency"] = req.urgency

        # 2. Determine Target Products
        target_prods = [str(e.normalized_value) for e in entities if e.entity_type == "product"]
        if not target_prods and requirements:
            target_prods = [r.item_description for r in requirements if r.item_description != "Pharmaceutical Supplies"]

        # 3. Derive Inferred Business Category
        primary_intent = intent_result.primary_intent
        org_type = explicit_attrs.get("organization_type") or explicit_attrs.get("organization")

        text_lower = raw_text.lower()
        business_cat = "General Pharmaceutical Inquiry"
        if primary_intent == InquiryIntent.TENDER_RFQ:
            business_cat = "Institutional Tender / Government RFQ"
        elif primary_intent == InquiryIntent.DISTRIBUTOR_PARTNERSHIP:
            business_cat = "Commercial Channel / Distributor Partnership"
        elif "diagnostic" in text_lower or (requirements and requirements[0].product_category == "Diagnostics"):
            business_cat = "Diagnostic Laboratory Supply & Equipment"
        elif "hospital" in text_lower or (org_type and "hospital" in str(org_type).lower()):
            business_cat = "Hospital Formulary & Department Procurement"
        elif "clinic" in text_lower:
            business_cat = "Private Clinical Sourcing"
        elif primary_intent == InquiryIntent.BULK_PROCUREMENT:
            business_cat = "Large Volume Institutional Procurement"

        inferred_attrs["inferred_business_category"] = business_cat
        inferred_attrs["intent_classification_method"] = intent_result.method
        inferred_attrs["intent_confidence"] = intent_result.confidence

        # 4. Urgency Level
        # Stated urgency takes precedence; if unknown, infer based on commercial intent
        urgency_level = explicit_attrs.get("stated_urgency", "unknown")
        if urgency_level == "unknown":
            if primary_intent in (InquiryIntent.TENDER_RFQ, InquiryIntent.BULK_PROCUREMENT):
                inferred_attrs["inferred_priority"] = "Medium-High (Institutional Procurement)"
            else:
                inferred_attrs["inferred_priority"] = "Standard Follow-Up"

        # 5. Recommended Sales Action
        action = "Initiate exploratory sales contact and verify account requirements."
        if primary_intent == InquiryIntent.TENDER_RFQ:
            action = "Dispatch formal quotation and review institutional tender submission guidelines."
        elif primary_intent == InquiryIntent.PRICING_REQUEST:
            action = "Prepare official rate card / price quotation for requested items."
        elif primary_intent == InquiryIntent.DEMO_REQUEST:
            action = "Coordinate with field technical specialist to schedule product demonstration."
        elif primary_intent == InquiryIntent.DISTRIBUTOR_PARTNERSHIP:
            action = "Forward distributor onboarding agreement and territorial exclusivity requirements."
        elif primary_intent == InquiryIntent.PURCHASE_INTENT:
            if "pricing" in explicit_attrs.get("requested_deliverables", []):
                action = "Share pricing and technical specifications, then follow up within 24-48 hours."
            else:
                action = "Confirm stock availability and request delivery location details."

        return InquiryClassificationResult(
            business_category=business_cat,
            target_products=target_prods,
            urgency_level=urgency_level,
            inferred_attributes=inferred_attrs,
            explicit_attributes=explicit_attrs,
            recommended_sales_action=action,
        )
