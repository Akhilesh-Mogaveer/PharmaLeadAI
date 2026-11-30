"""Field mapping adapter connecting document extractions to Phases 1, 2, and 3.

Transforms raw ExtractedField dictionaries into normalized LeadRecord (Phase 1),
QualificationContext (Phase 2), and EvidenceRecord chains (Phase 3).
"""

from __future__ import annotations
import uuid
from typing import Dict, List, Optional, Tuple

from ..lead_intelligence.schemas import (
    FieldMetadata,
    LeadRecord,
    ProvenanceType,
    VerificationStatus,
)
from ..lead_intelligence.normalizer import (
    normalize_organization_name,
    normalize_contact_name,
    validate_email,
    validate_phone,
)
from ..lead_qualification.schemas import QualificationContext
from ..lead_verification.schemas import (
    EvidenceNature,
    EvidenceRecord,
    SourceCategory,
    VerificationMethod,
)
from .schemas import ExtractedField, DocumentMetadata


def map_extractions_to_subsystems(
    fields: Dict[str, ExtractedField],
    doc_metadata: DocumentMetadata,
    lead_id: Optional[str] = None,
) -> Tuple[LeadRecord, QualificationContext, List[EvidenceRecord]]:
    """Map raw extracted fields to Phase 1 LeadRecord, Phase 2 Context, and Phase 3 Evidence."""
    assigned_lead_id = lead_id or f"LEAD-DOC-{uuid.uuid4().hex[:8].upper()}"
    doc_id = doc_metadata.document_id

    # 1. Organization Mapping (Phase 1)
    org_field = fields.get("organization_name")
    org_raw = org_field.raw_value if (org_field and org_field.raw_value) else "Unknown Organization"
    org_conf = org_field.confidence_score if org_field else 0.50

    type_field = fields.get("organization_type")
    type_raw = type_field.raw_value if (type_field and type_field.raw_value) else "Hospital"

    city_field = fields.get("city")
    city_raw = city_field.raw_value if (city_field and city_field.raw_value) else None

    state_field = fields.get("state")
    state_raw = state_field.raw_value if (state_field and state_field.raw_value) else None

    norm_org = normalize_organization_name(
        raw_name=org_raw,
        city=city_raw,
        state=state_raw,
        provenance=ProvenanceType.DOCUMENT_EXTRACTION,
        confidence=org_conf,
    )
    norm_org.metadata.document_id = doc_id
    if type_raw and type_raw != "Hospital":
        norm_org.organization_type = type_raw

    # 2. Contact Mapping (Phase 1)
    contact_field = fields.get("contact_name")
    contact_raw = contact_field.raw_value if (contact_field and contact_field.raw_value) else "Unknown Contact"
    contact_conf = contact_field.confidence_score if contact_field else 0.50

    desig_field = fields.get("designation")
    desig_raw = desig_field.raw_value if (desig_field and desig_field.raw_value) else None

    norm_contact = normalize_contact_name(
        raw_name=contact_raw,
        raw_designation=desig_raw,
        provenance=ProvenanceType.DOCUMENT_EXTRACTION,
        confidence=contact_conf,
    )
    norm_contact.metadata.document_id = doc_id

    # 3. Email Mapping (Phase 1)
    email_field = fields.get("email")
    email_raw = email_field.raw_value if (email_field and email_field.raw_value) else ""
    email_conf = email_field.confidence_score if email_field else 0.0

    val_email = validate_email(
        raw_email=email_raw,
        provenance=ProvenanceType.DOCUMENT_EXTRACTION,
        confidence=email_conf,
    )
    val_email.metadata.document_id = doc_id

    # 4. Phone Mapping (Phase 1)
    phone_field = fields.get("phone")
    phone_raw = phone_field.raw_value if (phone_field and phone_field.raw_value) else ""
    phone_conf = phone_field.confidence_score if phone_field else 0.0

    val_phone = validate_phone(
        raw_phone=phone_raw,
        provenance=ProvenanceType.DOCUMENT_EXTRACTION,
        confidence=phone_conf,
    )
    val_phone.metadata.document_id = doc_id

    # 5. Product & Commercial Attributes
    prod_field = fields.get("product_interest")
    products = [p.strip() for p in prod_field.raw_value.split(",")] if (prod_field and prod_field.raw_value) else []

    budget_field = fields.get("estimated_budget")
    budget_val: Optional[float] = None
    if budget_field and budget_field.raw_value:
        try:
            budget_val = float(budget_field.raw_value)
        except Exception:
            pass

    tender_field = fields.get("tender_notice_reference")
    tender_ref = tender_field.raw_value if (tender_field and tender_field.raw_value) else None

    # Derive aligned sales territory from city if available
    territory = None
    if norm_org.city:
        c_low = norm_org.city.lower()
        if "bengaluru" in c_low or "bangalore" in c_low:
            territory = "South (BLR / KA)"
        elif "mumbai" in c_low or "pune" in c_low:
            territory = "West (BOM / MH)"
        elif "delhi" in c_low or "gurugram" in c_low or "noida" in c_low:
            territory = "North (DEL / NCR)"
        elif "hyderabad" in c_low:
            territory = "South (HYD / TS)"
        elif "chennai" in c_low:
            territory = "South (CHN / TN)"
        elif "kolkata" in c_low:
            territory = "East (KOL / WB)"
        else:
            territory = norm_org.city

    # Construct Phase 1 Canonical LeadRecord
    lead_record = LeadRecord(
        lead_id=assigned_lead_id,
        organization=norm_org,
        contact=norm_contact,
        email=val_email,
        phone=val_phone,
        territory=territory,
        product_interest=products,
        estimated_budget=budget_val,
        tags=[f"DocCategory: {doc_metadata.document_category.value}"],
    )

    # Construct Phase 2 QualificationContext
    intent_guess = "Immediate Tender / RFP" if tender_ref else ("Quarterly Inquiry" if budget_val else "General Inquiry")
    qual_context = QualificationContext(
        purchase_intent=intent_guess,
        tender_notice_reference=tender_ref,
        target_products=products,
        estimated_budget_inr=budget_val,
    )

    # Construct Phase 3 EvidenceChain
    evidence_chain: List[EvidenceRecord] = []
    for f_name, f_obj in fields.items():
        if f_obj.raw_value:
            evidence_chain.append(
                EvidenceRecord(
                    evidence_id=f"EVD-DOC-{uuid.uuid4().hex[:6].upper()}",
                    field_name=f_name,
                    source_name=f"Document '{doc_metadata.source_filename}' (Page {f_obj.page_number})",
                    source_category=SourceCategory.DOCUMENT_EXTRACTION,
                    source_url=doc_metadata.document_id,
                    extracted_value=f_obj.raw_value,
                    verification_method=VerificationMethod.DOCUMENT_OCR_EXTRACTION,
                    confidence=f_obj.confidence_score,
                    evidence_nature=EvidenceNature.SUPPORTING if f_obj.confidence_score >= 0.70 else EvidenceNature.NEUTRAL_INSUFFICIENT,
                    notes=f"Extraction method: {f_obj.extraction_method}",
                )
            )

    return lead_record, qual_context, evidence_chain
