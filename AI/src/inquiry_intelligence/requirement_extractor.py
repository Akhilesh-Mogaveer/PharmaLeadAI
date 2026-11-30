"""Customer requirement extraction engine.

Transforms unstructured clinical inquiry text and extracted business entities into
structured CustomerRequirement items with explicit urgency, deliverables, and quantity.
"""

from __future__ import annotations
import re
from typing import List, Dict, Optional, Any

from .schemas import CustomerRequirement, InquiryIntent, ExtractedInquiryEntity
from .intent_classifier import InquiryIntentClassifier
from .entity_extractor import InquiryEntityExtractor, WORD_TO_NUMBER


# Deliverables Keywords
DELIVERABLE_PATTERNS = {
    "pricing": [r"\bpric(?:ing|e|es)\b", r"\bquot(?:ation|e)\b", r"\bcost\b", r"\brate card\b"],
    "specifications": [r"\bspecification(?:s)?\b", r"\bspecs\b", r"\btechnical details\b", r"\bdata sheet\b", r"\bbrochure\b"],
    "demo": [r"\bdemo\b", r"\bdemonstration\b", r"\bsample\b", r"\btrial unit\b"],
    "clinical_data": [r"\bclinical (?:trial|data)\b", r"\befficacy data\b", r"\bstability study\b"],
    "regulatory_dossier": [r"\bdossier\b", r"\bcoA\b", r"\bcertificate of analysis\b", r"\bgmp certificate\b"],
}

# Explicit Urgency Triggers (Never assume urgency without evidence!)
URGENCY_TRIGGERS = {
    "urgent": [r"\burgent\b", r"\burgently\b", r"\bemergency\b", r"\bcritical stockout\b", r"\bimmediately\b", r"\basap\b"],
    "high": [r"\bwithin 24 hours\b", r"\bwithin 2 days\b", r"\bthis week\b", r"\bhigh priority\b"],
    "medium": [r"\bwithin (?:a|1|2) week(?:s)?\b", r"\bnext month\b", r"\bcurrent quarter\b"],
    "low": [r"\bexploratory\b", r"\bnext year\b", r"\bfuture planning\b", r"\bno rush\b"],
}


class CustomerRequirementExtractor:
    """Extracts structured customer requirements from inquiries."""

    def __init__(self) -> None:
        pass

    def extract_requirements(
        self,
        text: str,
        entities: List[ExtractedInquiryEntity],
        intent: InquiryIntent,
    ) -> List[CustomerRequirement]:
        """Convert inquiry context and entities into discrete customer requirements."""
        if not text or not text.strip():
            return []

        text_lower = text.lower()

        # 1. Identify Requested Deliverables
        deliverables: List[str] = []
        for deliv, pats in DELIVERABLE_PATTERNS.items():
            if any(re.search(pat, text_lower) for pat in pats):
                deliverables.append(deliv)

        # 2. Identify Urgency based STRICTLY on explicit evidence
        urgency: str = "unknown"
        for u_level, pats in URGENCY_TRIGGERS.items():
            if any(re.search(pat, text_lower) for pat in pats):
                urgency = u_level
                break

        # 3. Resolve context entities
        loc_val: Optional[str] = None
        org_type_val: Optional[str] = None
        for ent in entities:
            if ent.entity_type == "location" and not loc_val:
                loc_val = str(ent.normalized_value)
            elif ent.entity_type == "organization_type" and not org_type_val:
                org_type_val = str(ent.normalized_value)
            elif ent.entity_type == "organization" and not org_type_val:
                # Infer organization type from canonical name if not explicitly set
                c_name = str(ent.normalized_value).lower()
                if "hospital" in c_name:
                    org_type_val = "Hospital"
                elif "diagnostic" in c_name or "lab" in c_name:
                    org_type_val = "Diagnostic Laboratory"
                elif "clinic" in c_name:
                    org_type_val = "Clinic"

        # 4. Extract Requirements
        # Look for multi-item requirements or single comprehensive requirement
        requirements: List[CustomerRequirement] = []

        # Check for multiple products with their own quantities e.g.:
        # "50 vials of OncoShield-500 and 20 kits of molecular diagnostic reagents"
        multi_item_pattern = r"(?:(\d+|one|two|three|four|five|ten|twenty|fifty|hundred)\s+)?([a-zA-Z0-9\s-]+?(?:systems|kits|vials|boxes|packs|infusions|reagents|oncoshield|immunotex|trastuzumab|bevacizumab))"
        matches = list(re.finditer(multi_item_pattern, text_lower))

        # Check if we have specific product entities
        prod_entities = [e for e in entities if e.entity_type == "product"]
        qty_entities = [e for e in entities if e.entity_type == "quantity"]
        timeline_entities = [e for e in entities if e.entity_type == "timeline"]
        timeline_val = str(timeline_entities[0].normalized_value) if timeline_entities else None

        if len(prod_entities) > 1:
            # Multi-product inquiry
            for prod_ent in prod_entities:
                prod_name = str(prod_ent.normalized_value)
                # Check for quantity associated with this product
                item_qty: Optional[int] = None
                # Check near product in text
                idx = text_lower.find(prod_ent.raw_text.lower())
                window = text_lower[max(0, idx - 30):min(len(text_lower), idx + len(prod_ent.raw_text) + 30)]
                m_q = re.search(r"\b(\d+)\b", window)
                if m_q:
                    item_qty = int(m_q.group(1))

                cat_ent = next((e for e in entities if e.entity_type == "product_category"), None)
                requirements.append(
                    CustomerRequirement(
                        item_description=prod_name,
                        quantity=item_qty,
                        product_category=str(cat_ent.normalized_value) if cat_ent else None,
                        organization_type=org_type_val,
                        location=loc_val,
                        intent=intent,
                        requested_deliverables=deliverables,
                        urgency=urgency,
                        timeline=timeline_val,
                    )
                )
        else:
            # Single requirement pattern or user's exact canonical example:
            # "We need three diagnostic testing systems for our hospital in Mangalore. Please share pricing and specifications."
            item_desc: str = "Pharmaceutical Supplies"
            if prod_entities:
                item_desc = str(prod_entities[0].normalized_value)
            else:
                # Extract requirement noun phrase after "we need" / "we require" / "looking for"
                need_match = re.search(r"(?:we need|we require|looking for|order for)\s+([a-zA-Z0-9\s-]+?)(?:\s+for|\s+in|\.|$)", text_lower)
                if need_match:
                    raw_phrase = need_match.group(1).strip()
                    # Strip leading quantity word e.g. "three diagnostic testing systems" -> "diagnostic testing systems"
                    parts = raw_phrase.split(maxsplit=1)
                    if parts and (parts[0] in WORD_TO_NUMBER or parts[0].isdigit()):
                        raw_phrase = parts[1] if len(parts) > 1 else raw_phrase
                    item_desc = raw_phrase.title()

            qty_val = int(qty_entities[0].normalized_value) if qty_entities else None
            cat_ent = next((e for e in entities if e.entity_type == "product_category"), None)

            requirements.append(
                CustomerRequirement(
                    item_description=item_desc,
                    quantity=qty_val,
                    product_category=str(cat_ent.normalized_value) if cat_ent else None,
                    organization_type=org_type_val,
                    location=loc_val,
                    intent=intent,
                    requested_deliverables=deliverables,
                    urgency=urgency,
                    timeline=timeline_val,
                )
            )

        return requirements
