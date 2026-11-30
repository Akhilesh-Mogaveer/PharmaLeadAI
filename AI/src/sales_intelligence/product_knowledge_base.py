"""Approved pharmaceutical product knowledge base and retrieval store.

Contains verified product technical specifications, approved indications,
regulatory credentials, and semantic retrieval capabilities.
"""

from __future__ import annotations
import re
from typing import Dict, List, Optional, Any, Tuple
from .schemas import ProductCatalogItem


# Approved Product Catalog (Strict Ground Truth)
APPROVED_CATALOG: List[ProductCatalogItem] = [
    ProductCatalogItem(
        sku_code="SKU-ONCO-500",
        product_name="OncoShield-500",
        therapeutic_area="Oncology",
        dosage_form="Lyophilized Powder for Solution for Infusion",
        strength_pack="500 mg per single-dose vial",
        approved_indications=[
            "HER2-overexpressing metastatic breast cancer",
            "HER2-positive early breast cancer post-surgery",
            "HER2-overexpressing advanced gastric or gastroesophageal junction adenocarcinoma",
        ],
        regulatory_status="CDSCO Approved Biologic (Form 46), WHO-GMP Certified Production",
        storage_condition="Refrigerated at 2°C to 8°C (36°F to 46°F). Do not freeze. Protect from light.",
        standard_delivery_lead_time_days=3,
        contraindications="Hypersensitivity to Trastuzumab, murine proteins, or excipients. Severe dyspnea at rest.",
        notes="Standard infusion duration: 90 minutes for initial dose, 30 minutes for maintenance doses.",
    ),
    ProductCatalogItem(
        sku_code="SKU-IMM-MAB",
        product_name="Immunotex-mAb",
        therapeutic_area="Biologics & Immunology",
        dosage_form="Solution for Intravenous Infusion",
        strength_pack="100 mg / 4 mL vial (25 mg/mL)",
        approved_indications=[
            "Moderately to severely active Rheumatoid Arthritis unresponsive to DMARDs",
            "Active Psoriatic Arthritis in adults",
            "Severe active Ankylosing Spondylitis",
        ],
        regulatory_status="CDSCO Biologics Division Approved, ISO 13485 Validated Cold Chain",
        storage_condition="Store at 2°C to 8°C. Do not shake.",
        standard_delivery_lead_time_days=4,
        contraindications="Active tuberculosis or severe infections. Moderate to severe heart failure (NYHA Class III/IV).",
        notes="Pre-screening for latent tuberculosis is mandatory prior to treatment initiation.",
    ),
    ProductCatalogItem(
        sku_code="SKU-DIAG-SYS3",
        product_name="Diagnostic Testing Systems",
        therapeutic_area="Diagnostics",
        dosage_form="Automated Benchtop Immunoassay & Molecular Analyzer",
        strength_pack="Benchtop automated unit with starter reagent pack (100 tests)",
        approved_indications=[
            "Multiplex biomarker oncology screening",
            "Automated chemiluminescence immunoassays (CLIA)",
            "Pathology and diagnostic laboratory clinical testing",
        ],
        regulatory_status="CDSCO Class C Medical Device Registration, CE-IVD Certified",
        storage_condition="Ambient operating temperature 18°C to 30°C. Reagent cartridges refrigerated at 2°C to 8°C.",
        standard_delivery_lead_time_days=10,
        contraindications="Non-clinical or non-IVD experimental usage without calibration.",
        notes="Includes 1-year comprehensive warranty, on-site installation, and technician training.",
    ),
    ProductCatalogItem(
        sku_code="SKU-CC-INF",
        product_name="Critical Care Infusions",
        therapeutic_area="Critical Care",
        dosage_form="Sterile Premixed Intravenous Infusion Solution",
        strength_pack="Pack of 10 bags (500 mL each, Polypropylene non-PVC bags)",
        approved_indications=[
            "ICU hemodilution and fluid resuscitation",
            "Electrolyte balance maintenance during surgical trauma",
            "Critical care volume restoration",
        ],
        regulatory_status="Indian Pharmacopoeia (IP) / USP Compliant, Sterile Pyrogen-Free certified",
        storage_condition="Store below 30°C. Do not freeze.",
        standard_delivery_lead_time_days=2,
        contraindications="Hypervolemia, severe congestive heart failure, hyperchloremic acidosis.",
        notes="Latex-free and DEHP-free port design for compatibility with all syringe and peristaltic infusion pumps.",
    ),
]

# Corporate & Compliance Knowledge Base
COMPANY_FACTS: List[Dict[str, str]] = [
    {
        "doc_id": "KB-CORP-01",
        "title": "Corporate Overview & Distribution Reach",
        "content": "PharmaLead AI / BioPharma Solutions operates GMP-certified manufacturing plants in Bengaluru and Hyderabad, with distribution logistics covering all Tier-1 and Tier-2 healthcare clusters across India. Average hospital delivery turnaround is 48-72 hours with end-to-end IoT temperature-monitored cold chain.",
    },
    {
        "doc_id": "KB-COMP-02",
        "title": "Quality Accreditations & Regulatory Approvals",
        "content": "All manufacturing facilities are certified under WHO-GMP, ISO 9001:2015, and ISO 13485:2016 for medical devices. Active formulations are approved by the Central Drugs Standard Control Organization (CDSCO) under the New Drugs and Clinical Trials Rules.",
    },
    {
        "doc_id": "KB-COMM-03",
        "title": "Commercial Pricing & Tender Submission Policy",
        "content": "Official institutional pricing, bulk hospital discounts, rate contracts, and tender bids are issued exclusively through authorized sales quotations with formal approval from the Commercial Pricing Committee. Standard payment terms are net 30 days for accredited hospitals.",
    },
]


class ProductKnowledgeBase:
    """Retrieval knowledge base for pharmaceutical products and company policies."""

    def __init__(self, catalog: Optional[List[ProductCatalogItem]] = None) -> None:
        self.catalog = catalog or APPROVED_CATALOG
        self.company_facts = COMPANY_FACTS

    def search_products(self, query: str) -> List[Tuple[ProductCatalogItem, float]]:
        """Retrieve matching catalog items with relevance scores."""
        query_lower = query.lower()
        results: List[Tuple[ProductCatalogItem, float]] = []

        for item in self.catalog:
            score = 0.0
            p_name_lower = item.product_name.lower()
            if p_name_lower in query_lower or query_lower in p_name_lower:
                score += 3.0
            if item.sku_code.lower() in query_lower:
                score += 4.0
            if item.therapeutic_area.lower() in query_lower:
                score += 2.0
            for ind in item.approved_indications:
                if any(w in ind.lower() for w in query_lower.split() if len(w) > 3):
                    score += 1.0

            if score > 0.0:
                results.append((item, score))

        results.sort(key=lambda x: x[1], reverse=True)
        return results

    def search_knowledge(self, query: str) -> List[Dict[str, Any]]:
        """Retrieve matching knowledge chunks for RAG grounding."""
        query_words = [w.lower() for w in re.findall(r"\b\w{3,}\b", query.lower())]
        matched_chunks: List[Dict[str, Any]] = []

        # 1. Search Catalog
        for prod in self.catalog:
            text = f"{prod.product_name} {prod.therapeutic_area} {prod.dosage_form} {prod.strength_pack} {' '.join(prod.approved_indications)} {prod.regulatory_status} {prod.storage_condition}"
            match_count = sum(1 for w in query_words if w in text.lower())
            if match_count > 0:
                matched_chunks.append({
                    "source_id": prod.sku_code,
                    "title": f"Product Catalog: {prod.product_name}",
                    "content": (
                        f"Product: {prod.product_name} ({prod.sku_code}). "
                        f"Therapeutic Area: {prod.therapeutic_area}. "
                        f"Form & Strength: {prod.dosage_form}, {prod.strength_pack}. "
                        f"Approved Indications: {'; '.join(prod.approved_indications)}. "
                        f"Storage: {prod.storage_condition}. "
                        f"Regulatory Status: {prod.regulatory_status}."
                    ),
                    "relevance": match_count,
                    "is_product": True,
                })

        # 2. Search Company Facts
        for fact in self.company_facts:
            match_count = sum(1 for w in query_words if w in fact["content"].lower() or w in fact["title"].lower())
            if match_count > 0:
                matched_chunks.append({
                    "source_id": fact["doc_id"],
                    "title": fact["title"],
                    "content": fact["content"],
                    "relevance": match_count,
                    "is_product": False,
                })

        matched_chunks.sort(key=lambda x: x["relevance"], reverse=True)
        return matched_chunks
