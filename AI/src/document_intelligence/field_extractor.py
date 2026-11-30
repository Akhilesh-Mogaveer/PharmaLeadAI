"""Pharmaceutical business entity and lead field extraction engine.

Extracts organization details, contact HCP/procurement info, and commercial parameters
using layout-aware key-value relationships, regular expressions, and medical domain patterns.
"""

from __future__ import annotations
import re
from typing import Dict, List, Any, Optional, Tuple

from .schemas import DocumentCategory, ExtractedField, ExtractionConfidenceLevel

# Indian Metros and Major Healthcare Cities
MAJOR_CITIES = [
    "bengaluru", "bangalore", "mumbai", "delhi", "new delhi", "gurugram", "gurgaon",
    "noida", "hyderabad", "chennai", "kolkata", "ahmedabad", "pune", "kochi",
    "chandigarh", "jaipur", "lucknow", "coimbatore", "mangalore", "surat", "nagpur",
    "indore", "patna", "bhopal", "ludhiana", "vadodara", "visakhapatnam"
]

# Indian States
INDIAN_STATES = [
    "karnataka", "maharashtra", "delhi", "tamil nadu", "telangana", "andhra pradesh",
    "west bengal", "gujarat", "kerala", "uttar pradesh", "rajasthan", "punjab",
    "haryana", "madhya pradesh", "bihar", "odisha"
]

# Common Healthcare Product Keywords
CORE_PRODUCTS = [
    "oncoshield-500", "oncoshield", "immunotex-mab", "immunotex", "trastuzumab",
    "bevacizumab", "rituximab", "pembrolizumab", "critical care infusions",
    "biomarker screening kits", "immuno-assay reagents", "molecular diagnostic kits",
    "monoclonal antibody", "biosimilar", "chemotherapy drug"
]


def extract_lead_fields(
    layout_data: Dict[str, Any],
    category: DocumentCategory = DocumentCategory.GENERAL_DOCUMENT,
    page_number: int = 1,
) -> Dict[str, ExtractedField]:
    """Extract comprehensive pharmaceutical lead fields from document layout and text."""
    qa_pairs = layout_data.get("qa_pairs", [])
    full_text = layout_data.get("text", "")
    headers = layout_data.get("headers", [])

    extracted: Dict[str, ExtractedField] = {}

    # Quick QA lookup map (lowercased question -> answer)
    qa_map: Dict[str, str] = {}
    for p in qa_pairs:
        q_clean = p.get("question", "").lower().strip()
        a_clean = p.get("answer", "").strip()
        if q_clean and a_clean:
            qa_map[q_clean] = a_clean

    def _find_in_qa(keys: List[str]) -> Optional[Tuple[str, str]]:
        """Search qa_map for any matching key."""
        for k in keys:
            for q_text, val in qa_map.items():
                if k in q_text:
                    return val, f"layoutlm_qa_pairing ('{q_text}')"
        return None

    # ==========================================
    # 1. Organization Information
    # ==========================================
    org_name = None
    org_method = "header_association"

    # Try QA keys first
    qa_org = _find_in_qa(["organization", "hospital", "institution", "company", "facility", "clinic", "lab", "distributor"])
    if qa_org:
        org_name, org_method = qa_org
    elif headers:
        # Check if first header contains hospital/clinic/pharma words
        for h in headers:
            if any(w in h.lower() for w in ["hospital", "clinic", "diagnostic", "pharma", "institute", "health", "centre", "center"]):
                org_name = h
                org_method = "header_heuristic"
                break

    # If still not found, check lines for known hospital patterns
    if not org_name:
        for line in full_text.splitlines():
            line_str = line.strip()
            if any(w in line_str.lower() for w in ["hospital", "clinic", "diagnostic", "institute", "medical center"]):
                if len(line_str.split()) <= 10:
                    org_name = line_str
                    org_method = "line_heuristic"
                    break

    extracted["organization_name"] = ExtractedField(
        field_name="organization_name",
        raw_value=org_name,
        normalized_value=org_name,
        confidence_score=0.92 if qa_org else (0.80 if org_name else 0.0),
        confidence_level=ExtractionConfidenceLevel.HIGH_CONFIDENCE if qa_org else (ExtractionConfidenceLevel.MEDIUM_CONFIDENCE if org_name else ExtractionConfidenceLevel.NOT_FOUND),
        extraction_method=org_method,
        page_number=page_number,
    )

    # Organization Type
    org_type = None
    qa_type = _find_in_qa(["type", "category", "organization type", "entity type"])
    if qa_type:
        org_type = qa_type[0]
    elif org_name:
        org_lower = org_name.lower()
        if "multispecialty" in org_lower:
            org_type = "Multispecialty Hospital"
        elif "hospital" in org_lower:
            org_type = "Hospital"
        elif "diagnostic" in org_lower or "pathology" in org_lower:
            org_type = "Diagnostic Laboratory"
        elif "college" in org_lower or "research" in org_lower:
            org_type = "Medical College / Research Institute"
        elif "clinic" in org_lower:
            org_type = "Specialty Clinic"
        elif "distributor" in org_lower or "agency" in org_lower:
            org_type = "Pharmaceutical Distributor"

    extracted["organization_type"] = ExtractedField(
        field_name="organization_type",
        raw_value=org_type,
        normalized_value=org_type,
        confidence_score=0.90 if org_type else 0.0,
        confidence_level=ExtractionConfidenceLevel.HIGH_CONFIDENCE if org_type else ExtractionConfidenceLevel.NOT_FOUND,
        extraction_method="keyword_classification" if org_type else "none",
        page_number=page_number,
    )

    # City & State & Address
    city = None
    state = None
    qa_city = _find_in_qa(["city", "location", "place", "headquarters"])
    if qa_city:
        city = qa_city[0]
    else:
        for c in MAJOR_CITIES:
            if re.search(rf"\b{c}\b", full_text.lower()):
                city = c.title()
                break

    for s in INDIAN_STATES:
        if re.search(rf"\b{s}\b", full_text.lower()):
            state = s.title()
            break

    extracted["city"] = ExtractedField(
        field_name="city",
        raw_value=city,
        normalized_value=city,
        confidence_score=0.92 if qa_city else (0.85 if city else 0.0),
        confidence_level=ExtractionConfidenceLevel.HIGH_CONFIDENCE if city else ExtractionConfidenceLevel.NOT_FOUND,
        extraction_method=qa_city[1] if qa_city else "city_dictionary_match",
        page_number=page_number,
    )

    extracted["state"] = ExtractedField(
        field_name="state",
        raw_value=state,
        normalized_value=state,
        confidence_score=0.88 if state else 0.0,
        confidence_level=ExtractionConfidenceLevel.HIGH_CONFIDENCE if state else ExtractionConfidenceLevel.NOT_FOUND,
        extraction_method="state_dictionary_match" if state else "none",
        page_number=page_number,
    )

    # PIN Code (6 digits)
    pin_match = re.search(r"\b([1-9][0-9]{5})\b", full_text)
    pin_val = pin_match.group(1) if pin_match else None
    extracted["pin_code"] = ExtractedField(
        field_name="pin_code",
        raw_value=pin_val,
        normalized_value=pin_val,
        confidence_score=0.95 if pin_val else 0.0,
        confidence_level=ExtractionConfidenceLevel.HIGH_CONFIDENCE if pin_val else ExtractionConfidenceLevel.NOT_FOUND,
        extraction_method="regex_pin_match" if pin_val else "none",
        page_number=page_number,
    )

    # ==========================================
    # 2. Contact Information
    # ==========================================
    contact_name = None
    contact_method = "regex_name_heuristic"

    qa_contact = _find_in_qa(["contact person", "contact", "name", "doctor", "physician", "delegate", "applicant", "representative"])
    if qa_contact:
        contact_name, contact_method = qa_contact
    else:
        # Search for Dr. or Prof. or Mr./Ms.
        dr_match = re.search(r"\b(Dr\.|Prof\.|Mr\.|Ms\.)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)", full_text)
        if dr_match:
            contact_name = dr_match.group(0).strip()
            contact_method = "honorific_regex"

    extracted["contact_name"] = ExtractedField(
        field_name="contact_name",
        raw_value=contact_name,
        normalized_value=contact_name,
        confidence_score=0.92 if qa_contact else (0.85 if contact_name else 0.0),
        confidence_level=ExtractionConfidenceLevel.HIGH_CONFIDENCE if contact_name else ExtractionConfidenceLevel.NOT_FOUND,
        extraction_method=contact_method,
        page_number=page_number,
    )

    # Designation & Department
    designation = None
    qa_desig = _find_in_qa(["designation", "title", "role", "position"])
    if qa_desig:
        designation = qa_desig[0]
    else:
        desig_match = re.search(r"\b(Head of [A-Za-z]+|Director|Chief Oncologist|Procurement Manager|Purchasing Officer|Medical Director|Consultant Physician)\b", full_text, re.IGNORECASE)
        if desig_match:
            designation = desig_match.group(0).title()

    extracted["designation"] = ExtractedField(
        field_name="designation",
        raw_value=designation,
        normalized_value=designation,
        confidence_score=0.88 if designation else 0.0,
        confidence_level=ExtractionConfidenceLevel.HIGH_CONFIDENCE if designation else ExtractionConfidenceLevel.NOT_FOUND,
        extraction_method=qa_desig[1] if qa_desig else "regex_clinical_role",
        page_number=page_number,
    )

    # Email extraction
    email_val = None
    qa_email = _find_in_qa(["email", "e-mail", "mail"])
    if qa_email and "@" in qa_email[0]:
        email_val = qa_email[0]
    else:
        em_match = re.search(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b", full_text)
        if em_match:
            email_val = em_match.group(0)

    extracted["email"] = ExtractedField(
        field_name="email",
        raw_value=email_val,
        normalized_value=email_val.lower() if email_val else None,
        confidence_score=0.98 if email_val else 0.0,
        confidence_level=ExtractionConfidenceLevel.HIGH_CONFIDENCE if email_val else ExtractionConfidenceLevel.NOT_FOUND,
        extraction_method="regex_rfc5322_email" if email_val else "none",
        page_number=page_number,
    )

    # Phone extraction (Indian formats: +91 ..., 080-..., 10-digit mobile)
    phone_val = None
    qa_phone = _find_in_qa(["phone", "mobile", "tel", "contact no", "telephone", "cell"])
    if qa_phone and any(ch.isdigit() for ch in qa_phone[0]):
        phone_val = qa_phone[0]
    else:
        ph_match = re.search(r"(?:\+91[\s-]?)?[6789]\d{9}\b", full_text)
        if not ph_match:
            ph_match = re.search(r"(?:\+91[\s-]?)?0?\d{2,4}[\s-]?\d{6,8}\b", full_text)
        if ph_match:
            phone_val = ph_match.group(0).strip()

    extracted["phone"] = ExtractedField(
        field_name="phone",
        raw_value=phone_val,
        normalized_value=phone_val,
        confidence_score=0.95 if phone_val else 0.0,
        confidence_level=ExtractionConfidenceLevel.HIGH_CONFIDENCE if phone_val else ExtractionConfidenceLevel.NOT_FOUND,
        extraction_method="regex_e164_phone" if phone_val else "none",
        page_number=page_number,
    )

    # ==========================================
    # 3. Commercial Information
    # ==========================================
    # Product interest
    products_found: List[str] = []
    qa_prod = _find_in_qa(["product", "products", "product interest", "molecules", "therapy area", "items"])
    if qa_prod:
        products_found.append(qa_prod[0])
    for cp in CORE_PRODUCTS:
        if cp.lower() in full_text.lower():
            products_found.append(cp.title())

    prod_str = ", ".join(list(dict.fromkeys(products_found))) if products_found else None
    extracted["product_interest"] = ExtractedField(
        field_name="product_interest",
        raw_value=prod_str,
        normalized_value=prod_str,
        confidence_score=0.92 if prod_str else 0.0,
        confidence_level=ExtractionConfidenceLevel.HIGH_CONFIDENCE if prod_str else ExtractionConfidenceLevel.NOT_FOUND,
        extraction_method="product_catalog_match" if prod_str else "none",
        page_number=page_number,
    )

    # Purchase Intent / Tender Ref
    tender_ref = None
    qa_tender = _find_in_qa(["tender no", "tender ref", "rfq no", "bid ref", "nit no"])
    if qa_tender:
        tender_ref = qa_tender[0]
    else:
        tdr_match = re.search(r"\b(TDR-[A-Za-z0-9-]+|NIT/\d{4}/\d+|RFQ-\d+)\b", full_text)
        if tdr_match:
            tender_ref = tdr_match.group(0)

    extracted["tender_notice_reference"] = ExtractedField(
        field_name="tender_notice_reference",
        raw_value=tender_ref,
        normalized_value=tender_ref,
        confidence_score=0.96 if tender_ref else 0.0,
        confidence_level=ExtractionConfidenceLevel.HIGH_CONFIDENCE if tender_ref else ExtractionConfidenceLevel.NOT_FOUND,
        extraction_method="tender_regex_match" if tender_ref else "none",
        page_number=page_number,
    )

    # Estimated Budget (INR)
    budget_val = None
    qa_budget = _find_in_qa(["budget", "estimated value", "deal size", "total amount", "procurement budget"])
    if qa_budget:
        digits_only = re.sub(r"[^0-9.]", "", qa_budget[0])
        try:
            budget_val = str(float(digits_only))
        except Exception:
            budget_val = qa_budget[0]
    else:
        b_match = re.search(r"(?:₹|INR|Rs\.?)\s*([0-9,]+(?:\.[0-9]+)?)", full_text)
        if b_match:
            clean_num = b_match.group(1).replace(",", "")
            try:
                budget_val = str(float(clean_num))
            except Exception:
                pass

    extracted["estimated_budget"] = ExtractedField(
        field_name="estimated_budget",
        raw_value=budget_val,
        normalized_value=budget_val,
        confidence_score=0.90 if budget_val else 0.0,
        confidence_level=ExtractionConfidenceLevel.HIGH_CONFIDENCE if budget_val else ExtractionConfidenceLevel.NOT_FOUND,
        extraction_method="currency_regex_match" if budget_val else "none",
        page_number=page_number,
    )

    return extracted
