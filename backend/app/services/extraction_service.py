"""
Deterministic Pharmaceutical Lead Information Extraction & Field Provenance Service.
Extracts structured B2B healthcare fields from unstructured inquiry text, business cards,
conference badges, or tender excerpts, assigning honest per-field confidence scores and
flagging uncertain fields (< 0.85) for mandatory human verification.
"""
from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal
import re
from typing import Any, Dict, List, Optional


ENTITY_KEYWORDS = [
    ("Multispecialty Hospital", ["multispecialty", "hospital", "medical college", "institute of medical", "healthcare"]),
    ("Diagnostic Laboratory", ["diagnostic", "diagnostics", "pathology", "reference lab", "molecular lab", "genomic"]),
    ("Specialty Clinic", ["clinic", "daycare", "oncology centre", "heart centre", "specialty"]),
    ("Distributor", ["distributor", "distributors", "cold-chain", "supply", "pharma agency", "wholesaler"]),
    ("Research Institution", ["research", "cellular", "institute", "biotech", "academic"]),
    ("Pharmacy", ["pharmacy", "chemist", "formulary"]),
]

THERAPY_KEYWORDS = [
    ("Oncology", ["oncology", "oncotrack", "ngs", "ctdna", "liquid biopsy", "tumor", "tumour", "cancer", "molecular oncology"]),
    ("Cardiology", ["cardiology", "cardioguard", "troponin", "cath lab", "heart", "cardiac"]),
    ("Vaccines", ["vaccine", "vaccines", "vaxishield", "immunization", "cold-chain", "biologics"]),
    ("Diagnostics", ["diagnostics", "pathorapid", "pcr", "multiplex", "assay", "nabl", "ivd"]),
    ("Neurology", ["neurology", "neuro", "stroke", "cns", "epilepsy"]),
]

PRODUCT_CATALOG_MATCHES = [
    ("OncoTrack Comprehensive NGS Assay Suite", ["comprehensive ngs", "oncotrack ngs", "solid-tumour ngs", "ngs assay suite", "500-gene"]),
    ("OncoTrack Liquid Biopsy ctDNA Kit", ["liquid biopsy", "ctdna"]),
    ("PathoRapid Multiplex PCR System", ["pathorapid", "multiplex pcr", "pcr system"]),
    ("VaxiShield Adult & Institutional Immunization Portfolio", ["vaxishield", "immunization", "cold-chain vaccine"]),
    ("CardioGuard High-Sensitivity Troponin & Biomarker Panel", ["cardioguard", "troponin"]),
]

INDIAN_CITIES = {
    "bengaluru": ("Bengaluru", "Karnataka", "TERR-KA-BLR"),
    "bangalore": ("Bengaluru", "Karnataka", "TERR-KA-BLR"),
    "mangaluru": ("Mangaluru", "Karnataka", "TERR-KA-COAST"),
    "mangalore": ("Mangaluru", "Karnataka", "TERR-KA-COAST"),
    "udupi": ("Udupi", "Karnataka", "TERR-KA-COAST"),
    "mumbai": ("Mumbai", "Maharashtra", "TERR-MH-MUM"),
    "pune": ("Pune", "Maharashtra", "TERR-MH-MUM"),
    "hyderabad": ("Hyderabad", "Telangana", "TERR-TG-HYD"),
    "chennai": ("Chennai", "Tamil Nadu", "TERR-TN-CHE"),
    "delhi": ("Delhi", "Delhi NCR", "TERR-DL-NCR"),
}


def extract_lead_fields_with_provenance(
    raw_text: str,
    source_channel: str = "Business Card / Document Upload",
    source_reference: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Delegates extraction to AI Phase 4 (`AI.src.document_intelligence`) and falls back
    explicitly only if the AI subsystem times out or raises an error. Uncertain fields
    (< 0.85 confidence) are flagged as 'Needs Human Review'.
    """
    from app.ai_adapters.document_adapter import extract_text_with_document_ai

    ai_res = extract_text_with_document_ai(
        raw_text=raw_text,
        source_channel=source_channel,
        source_reference=source_reference,
    )
    if not ai_res.get("is_fallback") and ai_res.get("extracted_fields"):
        return ai_res

    text = (raw_text or "").strip()
    lower = text.lower()
    src_ref = source_reference or source_channel
    extracted: Dict[str, Any] = {}
    provenance: List[Dict[str, Any]] = []

    def add_field(
        field_name: str,
        value: Optional[str],
        method: str,
        confidence: float,
    ) -> None:
        extracted[field_name] = value
        status = (
            "Missing"
            if not value
            else ("Pending Verification" if confidence >= 0.85 else "Needs Human Review")
        )
        provenance.append(
            {
                "field_name": field_name,
                "extracted_value": str(value) if value is not None else None,
                "original_source": src_ref,
                "extraction_method": method,
                "source_service": method,
                "confidence": round(confidence, 2),
                "verification_status": status,
                "verified_by_human": False,
                "review_timestamp": None,
            }
        )

    # 1. Email extraction
    email_match = re.search(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", text)
    email_val = email_match.group(0).lower() if email_match else None
    is_inst_email = bool(email_val and not any(d in email_val for d in ("gmail.com", "yahoo.com", "hotmail.com")))
    add_field("contact_email", email_val, "regex_pattern_parser", 0.96 if is_inst_email else (0.82 if email_val else 0.0))

    # 2. Phone extraction
    phone_match = re.search(r"(\+91[\s-]?\d{2,5}[\s-]?\d{3,5}[\s-]?\d{3,5}|\b0?\d{2,4}[-\s]\d{6,8}\b|\b[6-9]\d{9}\b)", text)
    phone_val = phone_match.group(0).strip() if phone_match else None
    add_field("contact_phone", phone_val, "regex_pattern_parser", 0.93 if phone_val else 0.0)

    # 3. Registration / License ID
    reg_match = re.search(r"\b([A-Z]{2}-[A-Z]{2,4}-[A-Z]{3,5}-\d{3,6}|NABH-\d{4,6}|DL-[A-Z0-9-]{5,14})\b", text)
    reg_val = reg_match.group(1) if reg_match else None
    add_field("registration_number", reg_val, "identifier_pattern_matcher", 0.95 if reg_val else 0.40)

    # 4. Organization Name
    org_val: Optional[str] = None
    org_conf = 0.72
    org_label_match = re.search(r"(?:organization|institution|hospital|account|company)\s*[:\-]\s*([^\n\r|]+)", text, re.IGNORECASE)
    if org_label_match:
        org_val = org_label_match.group(1).strip()
        org_conf = 0.94
    else:
        for line in [ln.strip() for ln in text.splitlines() if ln.strip()]:
            if any(k in line.lower() for k in ("hospital", "institute", "diagnostics", "laboratory", "clinic", "distributors", "centre", "center")):
                org_val = re.sub(r"^(org|institution)\s*:\s*", "", line, flags=re.IGNORECASE).strip()
                org_conf = 0.88
                break
    add_field("organization_name", org_val, "entity_line_classifier", org_conf if org_val else 0.0)

    # 5. Contact Person & Title
    contact_val: Optional[str] = None
    contact_conf = 0.70
    doc_match = re.search(r"\b(Dr\.?\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\b", text)
    label_contact = re.search(r"(?:contact|name|clinician|stakeholder)\s*[:\-]\s*([^\n\r|,]+)", text, re.IGNORECASE)
    if label_contact:
        contact_val = label_contact.group(1).strip()
        contact_conf = 0.92
    elif doc_match:
        contact_val = doc_match.group(1).strip()
        contact_conf = 0.89
    add_field("contact_name", contact_val, "person_salutation_extractor", contact_conf if contact_val else 0.0)

    title_match = re.search(r"(?:title|designation|role)\s*[:\-]\s*([^\n\r|]+)", text, re.IGNORECASE)
    if not title_match:
        title_match = re.search(r"\b((?:Head|Director|Chief|VP|Vice President|Professor|Manager|Coordinator) of [A-Za-z &]+|Medical Director|Procurement Officer)\b", text)
    title_val = title_match.group(1).strip() if title_match else None
    add_field("contact_title", title_val, "role_phrase_extractor", 0.86 if title_val else 0.55)

    # 6. Department
    dept_match = re.search(r"(?:department|dept|unit|division)\s*[:\-]\s*([^\n\r|,]+)", text, re.IGNORECASE)
    dept_val = dept_match.group(1).strip() if dept_match else ("Molecular Oncology & Pathology" if "oncology" in lower else None)
    add_field("department", dept_val, "department_classifier", 0.90 if dept_match else (0.76 if dept_val else 0.45))

    # 7. Organization Entity Classification
    entity_type = "Multispecialty Hospital"
    entity_conf = 0.68
    for label, kws in ENTITY_KEYWORDS:
        if any(kw in lower for kw in kws):
            entity_type = label
            entity_conf = 0.91
            break
    add_field("entity_type", entity_type, "domain_taxonomy_classifier", entity_conf)

    # 8. Therapeutic Area Classification
    therapy = "Diagnostics"
    therapy_conf = 0.66
    for label, kws in THERAPY_KEYWORDS:
        if any(kw in lower for kw in kws):
            therapy = label
            therapy_conf = 0.93
            break
    add_field("therapeutic_area", therapy, "therapeutic_keyword_classifier", therapy_conf)

    # 9. Product Interest Extraction
    prod_val: Optional[str] = None
    prod_conf = 0.62
    for prod_name, kws in PRODUCT_CATALOG_MATCHES:
        if any(kw in lower for kw in kws):
            prod_val = prod_name
            prod_conf = 0.90
            break
    if not prod_val:
        prod_label = re.search(r"(?:product|assay|interest|requirement)\s*[:\-]\s*([^\n\r]+)", text, re.IGNORECASE)
        if prod_label:
            prod_val = prod_label.group(1).strip()
            prod_conf = 0.79
    add_field("product_interest", prod_val, "catalog_entity_matcher", prod_conf if prod_val else 0.50)

    # 10. Geographic Information
    city_val, state_val, terr_code = "Bengaluru", "Karnataka", "TERR-KA-BLR"
    geo_conf = 0.60
    for key, (c_name, s_name, t_code) in INDIAN_CITIES.items():
        if key in lower:
            city_val, state_val, terr_code = c_name, s_name, t_code
            geo_conf = 0.95
            break
    add_field("city", city_val, "indian_gazetteer_matcher", geo_conf)
    extracted["state"] = state_val
    extracted["territory_code"] = terr_code

    # 11. Consent Detection
    consent_val = "Pending Verification"
    consent_conf = 0.74
    if any(p in lower for p in ("consent granted", "opt-in: yes", "consent: granted", "consented to scientific")):
        consent_val = "Granted"
        consent_conf = 0.94
    elif "restricted" in lower or "do not email" in lower:
        consent_val = "Restricted"
        consent_conf = 0.92
    add_field("consent_status", consent_val, "consent_clause_detector", consent_conf)

    # 12. Illustrative Potential (if mentioned)
    val_match = re.search(r"(?:₹|rs\.?|inr)\s*(\d+(?:\.\d+)?)\s*(?:lakhs?|l\b|cr|crores?)", lower)
    pot_lakhs = 60.0
    pot_conf = 0.64
    if val_match:
        num = float(val_match.group(1))
        pot_lakhs = num * 100.0 if "cr" in val_match.group(0) else num
        pot_conf = 0.88
    add_field("estimated_potential_lakhs", f"{pot_lakhs:.1f}", "currency_value_extractor", pot_conf)

    uncertain_fields = [
        p["field_name"] for p in provenance if p["verification_status"] in ("Needs Human Review", "Missing")
    ]

    return {
        "source_channel": source_channel,
        "extraction_engine": "deterministic_pharma_ner_v1",
        "extracted_at": datetime.now(timezone.utc).isoformat(),
        "extracted_fields": extracted,
        "provenance_entries": provenance,
        "uncertain_fields": uncertain_fields,
        "requires_human_review": True,
        "notice": (
            "Rule-and-pattern extraction output. Unverified fields are never automatically "
            "converted into verified CRM customer facts without human review."
        ),
    }
