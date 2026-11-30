"""Evidence-gap analysis and data verification intelligence for pharmaceutical leads.

Assesses data completeness, flags low-confidence or provenance risks, evaluates
human verification necessity, and generates prescriptive recommended next actions.
"""

from __future__ import annotations
from typing import List, Dict, Any
from .schemas import (
    LeadRecord,
    EvidenceGapReport,
    ProvenanceType,
    VerificationStatus,
)

# Field completeness weights totaling 1.0
FIELD_WEIGHTS = {
    "organization_name": 0.25,
    "contact_name": 0.20,
    "email": 0.15,
    "phone": 0.15,
    "designation": 0.10,
    "city": 0.10,
    "product_interest": 0.05,
}

CONFIDENCE_THRESHOLD = 0.75


def analyze_evidence_gaps(lead: LeadRecord) -> EvidenceGapReport:
    """Perform comprehensive audit on lead completeness, field confidences, and validation deficits."""
    missing_critical: List[str] = []
    low_confidence: List[str] = []
    provenance_risks: List[str] = []
    recommended_actions: List[str] = []

    earned_score = 0.0

    # 1. Organization Check
    org = lead.organization
    if not org.raw_name or org.canonical_name == "Unknown Organization":
        missing_critical.append("organization_name")
        recommended_actions.append("Acquire valid hospital or clinic legal name from official registration.")
    else:
        earned_score += FIELD_WEIGHTS["organization_name"]
        if org.metadata.confidence < CONFIDENCE_THRESHOLD:
            low_confidence.append(f"organization_name (confidence: {org.metadata.confidence:.2f})")
        if org.metadata.provenance == ProvenanceType.OCR_FALLBACK and org.metadata.confidence < 0.80:
            provenance_risks.append("Organization name derived from noisy OCR fallback; review document header.")

    # 2. Contact Check
    contact = lead.contact
    if not contact.first_name and not contact.last_name:
        missing_critical.append("contact_name")
        recommended_actions.append("Identify Key Opinion Leader (KOL), attending physician, or procurement lead.")
    else:
        earned_score += FIELD_WEIGHTS["contact_name"]
        if contact.metadata.confidence < CONFIDENCE_THRESHOLD:
            low_confidence.append(f"contact_name (confidence: {contact.metadata.confidence:.2f})")
        if contact.metadata.provenance == ProvenanceType.OCR_FALLBACK and contact.metadata.confidence < 0.80:
            provenance_risks.append("Physician name derived from low-confidence handwriting or degraded scan.")

    # 3. Designation Check
    if not contact.designation:
        recommended_actions.append("Confirm healthcare professional's exact clinical role (e.g., Head of Oncology, CMO).")
    else:
        earned_score += FIELD_WEIGHTS["designation"]

    # 4. Email Check
    email = lead.email
    if not email.is_valid:
        missing_critical.append("email")
        recommended_actions.append("Capture institutional or corporate email address for formal quotation.")
    else:
        earned_score += FIELD_WEIGHTS["email"]
        if email.metadata.confidence < CONFIDENCE_THRESHOLD:
            low_confidence.append(f"email (confidence: {email.metadata.confidence:.2f})")
        if email.is_free_provider:
            provenance_risks.append(f"Email uses public provider ({email.domain}); institutional domain preferred for compliance.")
            recommended_actions.append("Request hospital domain email to confirm institutional purchasing authority.")

    # 5. Phone Check
    phone = lead.phone
    if not phone.is_valid:
        missing_critical.append("phone")
        recommended_actions.append("Acquire direct mobile or hospital board extension for scheduling sales calls.")
    else:
        earned_score += FIELD_WEIGHTS["phone"]
        if phone.metadata.confidence < CONFIDENCE_THRESHOLD:
            low_confidence.append(f"phone (confidence: {phone.metadata.confidence:.2f})")

    # 6. City / Territory Check
    if not org.city:
        missing_critical.append("city")
        recommended_actions.append("Specify hospital city or district to ensure appropriate territory assignment.")
    else:
        earned_score += FIELD_WEIGHTS["city"]

    # 7. Product Interest Check
    if not lead.product_interest:
        recommended_actions.append("Log target therapy area or pharmaceutical portfolio of interest.")
    else:
        earned_score += FIELD_WEIGHTS["product_interest"]

    completeness_score = round(min(1.0, earned_score), 2)

    # Determine if human verification is required
    requires_human_verification = (
        len(missing_critical) >= 2
        or len(low_confidence) > 0
        or len(provenance_risks) > 0
        or org.metadata.verification_status == VerificationStatus.UNVERIFIED
        or contact.metadata.verification_status == VerificationStatus.UNVERIFIED
    )

    if requires_human_verification and not recommended_actions:
        recommended_actions.append("Sales operations review required to verify field extraction against physical document.")

    return EvidenceGapReport(
        lead_id=lead.lead_id,
        data_completeness_score=completeness_score,
        missing_critical_fields=missing_critical,
        low_confidence_fields=low_confidence,
        provenance_risks=provenance_risks,
        requires_human_verification=requires_human_verification,
        recommended_actions=recommended_actions,
    )
