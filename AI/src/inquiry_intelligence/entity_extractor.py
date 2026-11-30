"""Entity extraction module for pharmaceutical B2B inquiries.

Extracts healthcare organizations, medical contacts, locations, products, quantities,
budgets, emails, phone numbers, and delivery timelines, linking with Phase 1 normalizers.
"""

from __future__ import annotations
import re
from typing import Dict, List, Optional, Any, Tuple

from ..lead_intelligence.normalizer import (
    normalize_organization_name,
    normalize_contact_name,
    validate_email,
    validate_phone,
)
from ..lead_intelligence.schemas import ProvenanceType
from .schemas import ExtractedInquiryEntity


# Number words to integer mapping
WORD_TO_NUMBER = {
    "one": 1, "two": 2, "three": 3, "four": 4, "five": 5,
    "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10,
    "fifteen": 15, "twenty": 20, "twenty-five": 25, "fifty": 50,
    "hundred": 100, "thousand": 1000,
}

# Known Major Indian Healthcare Locations
INDIAN_CITIES = [
    "mangalore", "mangaluru", "bengaluru", "bangalore", "mumbai", "delhi", "new delhi",
    "hyderabad", "chennai", "kolkata", "pune", "ahmedabad", "kochi", "coimbatore",
    "chandigarh", "lucknow", "jaipur", "indore", "surat", "nagpur", "patna",
    "bhopal", "ludhiana", "vadodara", "visakhapatnam", "mysuru", "mysore", "hubballi",
    "belagavi", "manipal", "udupi"
]

# Product Catalog & Broad Terminology
PHARMA_PRODUCT_KEYWORDS = [
    ("oncoshield-500", "OncoShield-500", "Oncology"),
    ("oncoshield", "OncoShield", "Oncology"),
    ("immunotex-mab", "Immunotex-mAb", "Biologics"),
    ("immunotex", "Immunotex", "Biologics"),
    ("trastuzumab", "Trastuzumab Biosimilar", "Oncology"),
    ("bevacizumab", "Bevacizumab Biosimilar", "Oncology"),
    ("rituximab", "Rituximab Biosimilar", "Oncology"),
    ("pembrolizumab", "Pembrolizumab", "Immunotherapy"),
    ("diagnostic testing systems", "Diagnostic Testing Systems", "Diagnostics"),
    ("diagnostic testing system", "Diagnostic Testing Systems", "Diagnostics"),
    ("diagnostic testing", "Diagnostic Testing Systems", "Diagnostics"),
    ("testing systems", "Diagnostic Testing Systems", "Diagnostics"),
    ("testing system", "Diagnostic Testing Systems", "Diagnostics"),
    ("molecular diagnostic kits", "Molecular Diagnostic Kits", "Diagnostics"),
    ("immuno-assay reagents", "Immuno-Assay Reagents", "Diagnostics"),
    ("critical care infusions", "Critical Care Infusions", "Critical Care"),
    ("monoclonal antibody", "Monoclonal Antibody", "Biologics"),
    ("chemotherapy drug", "Chemotherapy Infusions", "Oncology"),
]


class InquiryEntityExtractor:
    """Extracts named business entities from customer communications."""

    def __init__(self) -> None:
        pass

    def extract_entities(self, text: str) -> List[ExtractedInquiryEntity]:
        """Extract all identifiable business entities from inquiry text."""
        entities: List[ExtractedInquiryEntity] = []
        if not text:
            return entities

        # 1. Emails
        email_pattern = r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b"
        for match in re.finditer(email_pattern, text):
            raw_email = match.group()
            val_email = validate_email(raw_email, provenance=ProvenanceType.API_IMPORT)
            entities.append(
                ExtractedInquiryEntity(
                    entity_type="email",
                    raw_text=raw_email,
                    normalized_value=val_email.normalized_email or raw_email,
                    confidence=0.98 if val_email.is_valid else 0.50,
                    provenance="regex_email_extraction",
                )
            )

        # 2. Phone Numbers
        phone_pattern = r"(?:\+91[\s-]?)?[6789]\d{2,4}[\s-]?\d{3,6}\b|\b0\d{2,4}[-\s]?\d{6,8}\b"
        for match in re.finditer(phone_pattern, text):
            raw_phone = match.group()
            val_phone = validate_phone(raw_phone, provenance=ProvenanceType.API_IMPORT)
            if val_phone.is_valid:
                entities.append(
                    ExtractedInquiryEntity(
                        entity_type="phone",
                        raw_text=raw_phone,
                        normalized_value=val_phone.e164_format or raw_phone,
                        confidence=0.95,
                        provenance="regex_phone_extraction",
                    )
                )

        # 3. Locations
        text_lower = text.lower()
        for city in INDIAN_CITIES:
            # Word boundary check for location
            pattern = rf"\b{re.escape(city)}\b"
            match = re.search(pattern, text_lower)
            if match:
                raw_loc = text[match.start():match.end()]
                canonical_city = city.title()
                if city in ("mangaluru", "mangalore"):
                    canonical_city = "Mangalore"
                elif city in ("bengaluru", "bangalore"):
                    canonical_city = "Bengaluru"
                entities.append(
                    ExtractedInquiryEntity(
                        entity_type="location",
                        raw_text=raw_loc,
                        normalized_value=canonical_city,
                        confidence=0.92,
                        provenance="dictionary_geo_extraction",
                    )
                )
                break  # Primary city match

        # 4. Organizations (Hospital / Lab / Clinic / Distributor)
        org_pattern = r"\b([A-Z][a-zA-Z0-9&.,\s]+(?:Hospital|Hospitals|Hosp|Clinic|Diagnostics|Pathology|Laboratory|Medical College|Healthcare|Health City|Infirmary|Institute|Pharma|Distributors|Agency))\b"
        match_org = re.search(org_pattern, text)
        if match_org:
            raw_org = match_org.group(1).strip()
            norm_org = normalize_organization_name(raw_org, provenance=ProvenanceType.API_IMPORT)
            entities.append(
                ExtractedInquiryEntity(
                    entity_type="organization",
                    raw_text=raw_org,
                    normalized_value=norm_org.canonical_name,
                    confidence=0.90,
                    provenance="pattern_organization_extraction",
                )
            )
        else:
            # Check generic phrase e.g. "our hospital in Mangalore" or "diagnostic laboratory in Pune"
            generic_org_match = re.search(r"\b(?:our|the)\s+(hospital|clinic|diagnostic lab|laboratory|institute|pharmacy)\b", text_lower)
            if generic_org_match:
                org_type_str = generic_org_match.group(1).title()
                entities.append(
                    ExtractedInquiryEntity(
                        entity_type="organization_type",
                        raw_text=generic_org_match.group(0),
                        normalized_value=org_type_str,
                        confidence=0.85,
                        provenance="generic_org_context_extraction",
                    )
                )

        # 5. Contact Person
        contact_pattern = r"\b(?:Dr\.|Prof\.|Mr\.|Ms\.|Mrs\.)(?:\s*\(?(?:Dr\.|Prof\.|Mr\.|Ms\.|Mrs\.)\)?)*\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)+\b"
        match_contact = re.search(contact_pattern, text)
        if match_contact:
            raw_contact = match_contact.group(0)
            norm_contact = normalize_contact_name(raw_contact, provenance=ProvenanceType.API_IMPORT)
            entities.append(
                ExtractedInquiryEntity(
                    entity_type="contact",
                    raw_text=raw_contact,
                    normalized_value=norm_contact.full_name,
                    confidence=0.92,
                    provenance="salutation_contact_extraction",
                )
            )

        # 6. Quantities
        # e.g., "three diagnostic testing systems", "10 vials", "500 boxes"
        quantity_found: Optional[int] = None
        quantity_raw: Optional[str] = None
        # Word numbers first
        for word, val in WORD_TO_NUMBER.items():
            qty_word_pat = rf"\b{re.escape(word)}\s+(?:diagnostic|systems|units|vials|boxes|packs|machines|kits|testing|doses|pieces)\b"
            m = re.search(qty_word_pat, text_lower)
            if m:
                quantity_found = val
                quantity_raw = m.group(0).split()[0]
                break

        # Digits if word number not found
        if quantity_found is None:
            digit_qty_pat = r"\b(\d{1,5})\s*(?:diagnostic|systems|units|vials|boxes|packs|machines|kits|testing|doses|pieces)\b"
            m_digit = re.search(digit_qty_pat, text_lower)
            if m_digit:
                quantity_found = int(m_digit.group(1))
                quantity_raw = m_digit.group(1)

        if quantity_found is not None:
            entities.append(
                ExtractedInquiryEntity(
                    entity_type="quantity",
                    raw_text=quantity_raw or str(quantity_found),
                    normalized_value=quantity_found,
                    confidence=0.94,
                    provenance="quantity_regex_extraction",
                )
            )

        # 7. Products and Categories
        extracted_products = set()
        matched_spans = []
        sorted_products = sorted(PHARMA_PRODUCT_KEYWORDS, key=lambda x: len(x[0]), reverse=True)
        for term, canonical_name, category in sorted_products:
            for m in re.finditer(rf"\b{re.escape(term)}\b", text_lower):
                start, end = m.span()
                if any(s <= start and end <= e for s, e in matched_spans):
                    continue
                matched_spans.append((start, end))
                if canonical_name not in extracted_products:
                    extracted_products.add(canonical_name)
                    entities.append(
                        ExtractedInquiryEntity(
                            entity_type="product",
                            raw_text=term,
                            normalized_value=canonical_name,
                            confidence=0.92,
                            provenance="product_dictionary_match",
                        )
                    )
                    entities.append(
                        ExtractedInquiryEntity(
                            entity_type="product_category",
                            raw_text=term,
                            normalized_value=category,
                            confidence=0.90,
                            provenance="category_mapping",
                        )
                    )

        # 8. Budget
        budget_pattern = r"(?:INR|Rs\.?|USD|\$)\s*([\d,]+(?:\.\d+)?(?:\s*(?:lakh|crore|million|k))?)"
        match_budget = re.search(budget_pattern, text, re.IGNORECASE)
        if match_budget:
            entities.append(
                ExtractedInquiryEntity(
                    entity_type="budget",
                    raw_text=match_budget.group(0),
                    normalized_value=match_budget.group(0),
                    confidence=0.88,
                    provenance="budget_regex_match",
                )
            )

        # 9. Delivery Timeline
        timeline_pattern = r"\b(?:within|by|in)\s+(\d+\s*(?:days|weeks|months)|immediate|end of (?:the )?(?:month|quarter|Q[1-4]|year))\b"
        match_timeline = re.search(timeline_pattern, text_lower)
        if match_timeline:
            entities.append(
                ExtractedInquiryEntity(
                    entity_type="timeline",
                    raw_text=match_timeline.group(0),
                    normalized_value=match_timeline.group(0),
                    confidence=0.85,
                    provenance="timeline_regex_match",
                )
            )

        return entities
