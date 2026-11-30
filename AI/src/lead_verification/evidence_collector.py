"""Evidence collection and structured provenance assembly for pharmaceutical leads.

Assembles an audit-ready chain of custody distinguishing user submissions, document OCR,
internal CRM benchmarks, and external institutional verification sources.
"""

from __future__ import annotations
import uuid
from typing import List, Optional, Any, Dict
from datetime import datetime, timezone

from ..lead_intelligence.schemas import LeadRecord, ProvenanceType
from .schemas import (
    EvidenceNature,
    EvidenceRecord,
    SourceCategory,
    VerificationMethod,
)


def _map_provenance_to_source_category(prov: ProvenanceType) -> SourceCategory:
    """Map Phase 1 ProvenanceType to Phase 3 SourceCategory."""
    mapping = {
        ProvenanceType.DOCUMENT_EXTRACTION: SourceCategory.DOCUMENT_EXTRACTION,
        ProvenanceType.OCR_FALLBACK: SourceCategory.DOCUMENT_EXTRACTION,
        ProvenanceType.MANUAL_ENTRY: SourceCategory.USER_SUBMISSION,
        ProvenanceType.ENRICHMENT: SourceCategory.OFFICIAL_REGISTRY,
        ProvenanceType.API_IMPORT: SourceCategory.INTERNAL_CRM,
    }
    return mapping.get(prov, SourceCategory.USER_SUBMISSION)


def collect_lead_evidence(
    lead: LeadRecord,
    external_evidence: Optional[List[EvidenceRecord]] = None,
    crm_benchmark_lead: Optional[LeadRecord] = None,
) -> List[EvidenceRecord]:
    """Collect, tag, and assemble a complete chain of evidence for a given lead."""
    evidence_chain: List[EvidenceRecord] = []
    now_iso = datetime.now(timezone.utc).isoformat()

    # 1. Organization Evidence from LeadRecord
    org = lead.organization
    org_src_cat = _map_provenance_to_source_category(org.metadata.provenance)
    
    if org.raw_name and org.canonical_name != "Unknown Organization":
        evidence_chain.append(
            EvidenceRecord(
                evidence_id=f"EVD-ORG-{uuid.uuid4().hex[:8].upper()}",
                field_name="organization_name",
                source_name=f"LeadRecord ({org.metadata.provenance.value})",
                source_category=org_src_cat,
                source_url=org.metadata.document_id,
                extracted_value=org.normalized_name,
                verification_method=VerificationMethod.SYNTACTIC_CHECK if org_src_cat == SourceCategory.USER_SUBMISSION else VerificationMethod.DOCUMENT_OCR_EXTRACTION,
                confidence=org.metadata.confidence,
                evidence_nature=EvidenceNature.SUPPORTING if org.metadata.confidence >= 0.75 else EvidenceNature.NEUTRAL_INSUFFICIENT,
                timestamp=now_iso,
                notes=f"Canonical: {org.canonical_name}; Type: {org.organization_type}",
            )
        )
    else:
        evidence_chain.append(
            EvidenceRecord(
                evidence_id=f"EVD-ORG-{uuid.uuid4().hex[:8].upper()}",
                field_name="organization_name",
                source_name="LeadRecord Input",
                source_category=SourceCategory.USER_SUBMISSION,
                extracted_value=None,
                verification_method=VerificationMethod.SYNTACTIC_CHECK,
                confidence=0.0,
                evidence_nature=EvidenceNature.CONTRADICTING,
                timestamp=now_iso,
                notes="Missing or unidentifiable organization name.",
            )
        )

    # Organization Location Evidence
    if org.city:
        evidence_chain.append(
            EvidenceRecord(
                evidence_id=f"EVD-LOC-{uuid.uuid4().hex[:8].upper()}",
                field_name="city",
                source_name=f"Organization Record ({org.metadata.provenance.value})",
                source_category=org_src_cat,
                source_url=org.metadata.document_id,
                extracted_value=org.city,
                verification_method=VerificationMethod.SYNTACTIC_CHECK,
                confidence=org.metadata.confidence,
                evidence_nature=EvidenceNature.SUPPORTING,
                timestamp=now_iso,
                notes=f"State: {org.state or 'Unspecified'}; Branch: {org.branch_name or 'Main'}",
            )
        )

    # 2. Contact Evidence
    contact = lead.contact
    contact_src_cat = _map_provenance_to_source_category(contact.metadata.provenance)
    
    if contact.first_name or contact.last_name:
        evidence_chain.append(
            EvidenceRecord(
                evidence_id=f"EVD-CNT-{uuid.uuid4().hex[:8].upper()}",
                field_name="contact_name",
                source_name=f"Contact Record ({contact.metadata.provenance.value})",
                source_category=contact_src_cat,
                source_url=contact.metadata.document_id,
                extracted_value=contact.full_name,
                verification_method=VerificationMethod.SYNTACTIC_CHECK if contact_src_cat == SourceCategory.USER_SUBMISSION else VerificationMethod.DOCUMENT_OCR_EXTRACTION,
                confidence=contact.metadata.confidence,
                evidence_nature=EvidenceNature.SUPPORTING if contact.metadata.confidence >= 0.70 else EvidenceNature.NEUTRAL_INSUFFICIENT,
                timestamp=now_iso,
                notes=f"Role: {contact.designation or 'Unspecified'}; Dept: {contact.department or 'Unspecified'}",
            )
        )
    else:
        evidence_chain.append(
            EvidenceRecord(
                evidence_id=f"EVD-CNT-{uuid.uuid4().hex[:8].upper()}",
                field_name="contact_name",
                source_name="Contact Record Input",
                source_category=SourceCategory.USER_SUBMISSION,
                extracted_value=None,
                verification_method=VerificationMethod.SYNTACTIC_CHECK,
                confidence=0.0,
                evidence_nature=EvidenceNature.CONTRADICTING,
                timestamp=now_iso,
                notes="Missing contact individual name.",
            )
        )

    # 3. Email Evidence
    email = lead.email
    email_src_cat = _map_provenance_to_source_category(email.metadata.provenance)
    
    if email.raw_email:
        nature = EvidenceNature.SUPPORTING if email.is_valid else EvidenceNature.CONTRADICTING
        evidence_chain.append(
            EvidenceRecord(
                evidence_id=f"EVD-EML-{uuid.uuid4().hex[:8].upper()}",
                field_name="email",
                source_name=f"Email Validator ({email.metadata.provenance.value})",
                source_category=email_src_cat,
                source_url=email.metadata.document_id,
                extracted_value=email.normalized_email or email.raw_email,
                verification_method=VerificationMethod.SYNTACTIC_CHECK,
                confidence=email.metadata.confidence if email.is_valid else 0.20,
                evidence_nature=nature,
                timestamp=now_iso,
                notes=f"Domain: {email.domain}; IsFree: {email.is_free_provider}; Error: {email.error_message}",
            )
        )
    else:
        evidence_chain.append(
            EvidenceRecord(
                evidence_id=f"EVD-EML-{uuid.uuid4().hex[:8].upper()}",
                field_name="email",
                source_name="Email Validator",
                source_category=SourceCategory.USER_SUBMISSION,
                extracted_value=None,
                verification_method=VerificationMethod.SYNTACTIC_CHECK,
                confidence=0.0,
                evidence_nature=EvidenceNature.NEUTRAL_INSUFFICIENT,
                timestamp=now_iso,
                notes="No email address provided.",
            )
        )

    # 4. Phone Evidence
    phone = lead.phone
    phone_src_cat = _map_provenance_to_source_category(phone.metadata.provenance)
    
    if phone.raw_phone:
        nature = EvidenceNature.SUPPORTING if phone.is_valid else EvidenceNature.CONTRADICTING
        evidence_chain.append(
            EvidenceRecord(
                evidence_id=f"EVD-PHN-{uuid.uuid4().hex[:8].upper()}",
                field_name="phone",
                source_name=f"Phone Validator ({phone.metadata.provenance.value})",
                source_category=phone_src_cat,
                source_url=phone.metadata.document_id,
                extracted_value=phone.e164_format or phone.raw_phone,
                verification_method=VerificationMethod.SYNTACTIC_CHECK,
                confidence=phone.metadata.confidence if phone.is_valid else 0.25,
                evidence_nature=nature,
                timestamp=now_iso,
                notes=f"E164: {phone.e164_format}; Type: {phone.phone_type}; Country: {phone.country_code}",
            )
        )
    else:
        evidence_chain.append(
            EvidenceRecord(
                evidence_id=f"EVD-PHN-{uuid.uuid4().hex[:8].upper()}",
                field_name="phone",
                source_name="Phone Validator",
                source_category=SourceCategory.USER_SUBMISSION,
                extracted_value=None,
                verification_method=VerificationMethod.SYNTACTIC_CHECK,
                confidence=0.0,
                evidence_nature=EvidenceNature.NEUTRAL_INSUFFICIENT,
                timestamp=now_iso,
                notes="No phone number provided.",
            )
        )

    # 5. Internal CRM Benchmark Evidence (if supplied for cross-record verification)
    if crm_benchmark_lead:
        evidence_chain.append(
            EvidenceRecord(
                evidence_id=f"EVD-CRM-ORG-{uuid.uuid4().hex[:8].upper()}",
                field_name="organization_name",
                source_name=f"Internal CRM Lead #{crm_benchmark_lead.lead_id}",
                source_category=SourceCategory.INTERNAL_CRM,
                extracted_value=crm_benchmark_lead.organization.normalized_name,
                verification_method=VerificationMethod.CROSS_RECORD_CORRELATION,
                confidence=1.0,
                evidence_nature=EvidenceNature.SUPPORTING,
                timestamp=now_iso,
                notes=f"CRM Benchmark City: {crm_benchmark_lead.organization.city}",
            )
        )
        if crm_benchmark_lead.organization.city:
            evidence_chain.append(
                EvidenceRecord(
                    evidence_id=f"EVD-CRM-LOC-{uuid.uuid4().hex[:8].upper()}",
                    field_name="city",
                    source_name=f"Internal CRM Lead #{crm_benchmark_lead.lead_id}",
                    source_category=SourceCategory.INTERNAL_CRM,
                    extracted_value=crm_benchmark_lead.organization.city,
                    verification_method=VerificationMethod.CROSS_RECORD_CORRELATION,
                    confidence=1.0,
                    evidence_nature=EvidenceNature.SUPPORTING,
                    timestamp=now_iso,
                )
            )

    # 6. Append External Verified Evidence (e.g. registry records, third-party lookups)
    if external_evidence:
        for item in external_evidence:
            evidence_chain.append(item)

    return evidence_chain
