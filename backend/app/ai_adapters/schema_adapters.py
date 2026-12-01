"""Explicit Bidirectional Schema Adapters between Backend CRM Models and AI Subsystems.

Translates SQLAlchemy ORM entities (Lead, Organization, Contact, LeadFieldProvenance)
into canonical AI Phase 1-3 contracts (LeadRecord, QualificationContext, EvidenceRecord)
by delegating normalization and validation to AI Phase 1 (`AI.src.lead_intelligence.normalizer`).
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
import uuid

from app.ai_adapters.runtime import ensure_ai_sys_path
from app.models.crm import Contact, Lead, LeadFieldProvenance, Organization

ensure_ai_sys_path()

from AI.src.lead_intelligence.normalizer import (  # noqa: E402
    normalize_contact_name,
    normalize_organization_name,
    validate_email,
    validate_phone,
)
from AI.src.lead_intelligence.schemas import (  # noqa: E402
    LeadRecord,
    ProvenanceType,
    VerificationStatus as AIVerificationStatus,
)
from AI.src.lead_qualification.schemas import QualificationContext  # noqa: E402
from AI.src.lead_verification.schemas import (  # noqa: E402
    EvidenceNature,
    EvidenceRecord,
    SourceCategory,
    VerificationMethod,
)


def _infer_provenance_type(lead_source: Optional[str]) -> ProvenanceType:
    src = (lead_source or "").lower()
    if any(k in src for k in ("document", "pdf", "card", "scan", "ocr")):
        return ProvenanceType.DOCUMENT_EXTRACTION
    if any(k in src for k in ("csv", "api", "import", "portal", "tender")):
        return ProvenanceType.API_IMPORT
    return ProvenanceType.MANUAL_ENTRY


def lead_orm_to_ai_lead_record(
    lead: Lead,
    organization: Optional[Organization] = None,
    contact: Optional[Contact] = None,
) -> LeadRecord:
    """Adapt a backend CRM Lead ORM object into an AI Phase 1 canonical LeadRecord."""
    org = organization or getattr(lead, "organization", None)
    cnt = contact or getattr(lead, "primary_contact", None)
    prov_type = _infer_provenance_type(lead.lead_source)

    raw_org_name = org.name if org else f"Organization {lead.organization_id}"
    org_city = lead.city or (org.city if org else None)
    org_state = org.state if org else None

    norm_org = normalize_organization_name(
        raw_name=raw_org_name,
        city=org_city,
        state=org_state,
        provenance=prov_type,
        confidence=0.95 if (org and org.registration_number) else 0.85,
    )
    if lead.entity_type:
        norm_org.organization_type = lead.entity_type
    if org and org.branch_name and not norm_org.branch_name:
        norm_org.branch_name = org.branch_name
    if org and org.registration_number:
        norm_org.metadata.verification_status = AIVerificationStatus.VERIFIED
        norm_org.metadata.notes = f"Registration: {org.registration_number}"

    raw_contact_name = cnt.full_name if cnt else "Unknown Contact"
    norm_contact = normalize_contact_name(
        raw_name=raw_contact_name,
        raw_designation=cnt.job_title if cnt else None,
        provenance=prov_type,
        confidence=0.92 if cnt else 0.35,
    )
    if cnt and cnt.department and not norm_contact.department:
        norm_contact.department = cnt.department

    raw_email = cnt.email if cnt else ""
    val_email = validate_email(
        raw_email=raw_email,
        provenance=prov_type,
        confidence=0.95 if raw_email else 0.0,
    )
    if cnt and cnt.consent_status == "Granted" and val_email.is_valid:
        val_email.metadata.verification_status = AIVerificationStatus.VERIFIED

    raw_phone = (cnt.phone or "") if cnt else ""
    val_phone = validate_phone(
        raw_phone=raw_phone,
        provenance=prov_type,
        confidence=0.92 if raw_phone else 0.0,
    )

    products: List[str] = []
    if lead.product_interest:
        products.append(lead.product_interest.strip())
    if lead.therapeutic_area and lead.therapeutic_area.lower() not in (lead.product_interest or "").lower():
        products.append(lead.therapeutic_area.strip())

    # Convert INR Lakhs stored in CRM to INR expected by AI Phases 1, 2, 6, 8
    budget_inr: Optional[float] = None
    if lead.estimated_potential_lakhs is not None:
        budget_inr = round(float(lead.estimated_potential_lakhs) * 100_000.0, 2)

    tags: List[str] = []
    if lead.lead_source:
        tags.append(lead.lead_source)
    if lead.consent_status:
        tags.append(f"consent:{lead.consent_status}")

    return LeadRecord(
        lead_id=lead.lead_code or lead.id,
        organization=norm_org,
        contact=norm_contact,
        email=val_email,
        phone=val_phone,
        territory=lead.territory_id or org_city,
        product_interest=products,
        estimated_budget=budget_inr,
        notes=lead.notes,
        tags=tags,
    )


def lead_orm_to_qualification_context(
    lead: Lead,
    organization: Optional[Organization] = None,
    contact: Optional[Contact] = None,
) -> QualificationContext:
    """Adapt backend Lead/Org/Contact state into AI Phase 2 QualificationContext."""
    org = organization or getattr(lead, "organization", None)
    cnt = contact or getattr(lead, "primary_contact", None)

    title_lower = ((cnt.job_title or "") if cnt else "").lower()
    is_dm = any(
        k in title_lower
        for k in ("head", "director", "chief", "vp", "procurement", "formulary", "hod", "dean")
    )

    target_products: List[str] = []
    if lead.product_interest:
        target_products.append(lead.product_interest)
    if lead.therapeutic_area:
        target_products.append(lead.therapeutic_area)

    budget_inr = (
        round(float(lead.estimated_potential_lakhs) * 100_000.0, 2)
        if lead.estimated_potential_lakhs is not None
        else None
    )

    intent_lower = (lead.purchase_intent or "").lower()
    urgency = (
        "Immediate (< 30 days)"
        if ("high" in intent_lower or "immediate" in intent_lower)
        else ("Short-Term (1-3 months)" if "medium" in intent_lower else "Long-Term (6+ months)")
    )

    return QualificationContext(
        purchase_intent=lead.purchase_intent,
        engagement_type=lead.lead_source,
        urgency=urgency,
        decision_maker_identified=is_dm if cnt else False,
        target_products=target_products,
        estimated_budget_inr=budget_inr,
        existing_relationship=bool(org.existing_relationship) if org else False,
    )


def build_verification_evidence_chain(
    lead: Lead,
    organization: Optional[Organization] = None,
    contact: Optional[Contact] = None,
    provenance_records: Optional[List[LeadFieldProvenance]] = None,
) -> List[EvidenceRecord]:
    """Construct AI Phase 3 EvidenceRecord list from CRM registry, consent, and provenance rows."""
    org = organization or getattr(lead, "organization", None)
    cnt = contact or getattr(lead, "primary_contact", None)
    provs = provenance_records if provenance_records is not None else list(getattr(lead, "provenance_records", []) or [])
    evidence: List[EvidenceRecord] = []
    now_iso = datetime.now(timezone.utc).isoformat()

    if org and org.registration_number:
        evidence.append(
            EvidenceRecord(
                evidence_id=f"EV-REG-{org.id[:8]}",
                field_name="registration_number",
                source_name="CRM Institutional Registry",
                source_category=SourceCategory.OFFICIAL_REGISTRY,
                extracted_value=org.registration_number,
                verification_method=VerificationMethod.REGISTRY_LOOKUP,
                confidence=0.95,
                evidence_nature=EvidenceNature.SUPPORTING,
                timestamp=org.created_at.isoformat() if org.created_at else now_iso,
                notes=f"Registered identifier on file for {org.name}",
            )
        )

    if org and org.website:
        evidence.append(
            EvidenceRecord(
                evidence_id=f"EV-WEB-{org.id[:8]}",
                field_name="organization_website",
                source_name="CRM Institutional Profile",
                source_category=SourceCategory.INTERNAL_CRM,
                source_url=org.website,
                extracted_value=org.website,
                verification_method=VerificationMethod.DOMAIN_MATCHING,
                confidence=0.90,
                evidence_nature=EvidenceNature.SUPPORTING,
                timestamp=org.created_at.isoformat() if org.created_at else now_iso,
            )
        )

    if org and org.existing_relationship:
        evidence.append(
            EvidenceRecord(
                evidence_id=f"EV-CRM-{org.id[:8]}",
                field_name="organization_relationship",
                source_name="Historical CRM Account Master",
                source_category=SourceCategory.INTERNAL_CRM,
                extracted_value=True,
                verification_method=VerificationMethod.CROSS_RECORD_CORRELATION,
                confidence=0.98,
                evidence_nature=EvidenceNature.SUPPORTING,
                timestamp=now_iso,
            )
        )

    if cnt and cnt.consent_status == "Granted":
        evidence.append(
            EvidenceRecord(
                evidence_id=f"EV-CONSENT-{cnt.id[:8]}",
                field_name="contact_consent",
                source_name="CRM Consent Ledger",
                source_category=SourceCategory.INTERNAL_CRM,
                extracted_value=cnt.consent_status,
                verification_method=VerificationMethod.MANUAL_AUDIT,
                confidence=0.94,
                evidence_nature=EvidenceNature.SUPPORTING,
                timestamp=cnt.created_at.isoformat() if cnt.created_at else now_iso,
            )
        )

    for prov in provs:
        conf = float(prov.confidence) if prov.confidence is not None else 0.75
        evidence.append(
            EvidenceRecord(
                evidence_id=f"EV-PROV-{prov.id[:8] if prov.id else uuid.uuid4().hex[:8]}",
                field_name=prov.field_name,
                source_name=prov.source_reference or prov.source_service,
                source_category=SourceCategory.DOCUMENT_EXTRACTION,
                extracted_value=prov.extracted_value,
                verification_method=(
                    VerificationMethod.MANUAL_AUDIT
                    if prov.verified_by_human
                    else VerificationMethod.DOCUMENT_OCR_EXTRACTION
                ),
                confidence=max(0.0, min(1.0, conf)),
                evidence_nature=(
                    EvidenceNature.SUPPORTING
                    if conf >= 0.70 or prov.verified_by_human
                    else EvidenceNature.NEUTRAL_INSUFFICIENT
                ),
                timestamp=prov.created_at.isoformat() if prov.created_at else now_iso,
                notes=f"Human verified: {prov.verified_by_human}",
            )
        )

    return evidence
