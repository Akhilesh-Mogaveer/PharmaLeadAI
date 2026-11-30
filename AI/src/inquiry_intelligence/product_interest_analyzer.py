"""Product interest analysis and therapeutic area alignment module.

Analyzes explicit pharmaceutical product mentions, maps them to approved
therapeutic categories, and scores clinical portfolio alignment.
"""

from __future__ import annotations
import re
from typing import Dict, List, Set, Any, Tuple
from .schemas import ExtractedInquiryEntity


# Approved Catalog Categories and Key Target Products
APPROVED_THERAPEUTIC_AREAS: Dict[str, Dict[str, Any]] = {
    "Oncology": {
        "products": ["OncoShield-500", "Trastuzumab Biosimilar", "Bevacizumab Biosimilar", "Rituximab Biosimilar", "Chemotherapy Infusions"],
        "keywords": ["oncology", "cancer", "chemotherapy", "tumor", "infusion", "solid tumor", "carcinoma"],
    },
    "Biologics & Immunology": {
        "products": ["Immunotex-mAb", "Pembrolizumab", "Monoclonal Antibody"],
        "keywords": ["biologics", "immunology", "monoclonal", "antibody", "mab", "immuno-oncology"],
    },
    "Diagnostics": {
        "products": ["Diagnostic Testing Systems", "Molecular Diagnostic Kits", "Immuno-Assay Reagents"],
        "keywords": ["diagnostic", "testing", "assay", "pathology", "pcr", "molecular", "analyzer", "screening kit"],
    },
    "Critical Care": {
        "products": ["Critical Care Infusions"],
        "keywords": ["critical care", "icu", "anesthesia", "emergency", "saline", "parenteral"],
    },
}


class ProductInterestAnalyzer:
    """Analyzes customer product interests and therapeutic area fit."""

    def __init__(self) -> None:
        pass

    def analyze_interests(self, text: str, entities: List[ExtractedInquiryEntity]) -> Dict[str, Any]:
        """Map text and entities to therapeutic areas and target products."""
        text_lower = text.lower()
        matched_products: Set[str] = set()
        matched_areas: Set[str] = set()

        # From extracted entities
        for ent in entities:
            if ent.entity_type == "product":
                matched_products.add(str(ent.normalized_value))
            elif ent.entity_type == "product_category":
                matched_areas.add(str(ent.normalized_value))

        # Direct text scanning across catalog
        for area_name, area_info in APPROVED_THERAPEUTIC_AREAS.items():
            for prod in area_info["products"]:
                if prod.lower() in text_lower:
                    matched_products.add(prod)
                    matched_areas.add(area_name)
            for kw in area_info["keywords"]:
                if re.search(rf"\b{re.escape(kw)}\b", text_lower):
                    matched_areas.add(area_name)

        return {
            "target_products": sorted(list(matched_products)),
            "therapeutic_areas": sorted(list(matched_areas)),
            "is_portfolio_aligned": len(matched_products) > 0 or len(matched_areas) > 0,
        }
