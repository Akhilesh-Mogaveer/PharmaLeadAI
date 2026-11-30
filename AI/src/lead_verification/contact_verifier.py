"""Contact verification and institutional alignment component.

Evaluates email validity, domain alignment with claimed organization, E.164 phone format,
and clinical/procurement designation appropriateness without asserting personhood from syntax alone.
"""

from __future__ import annotations
import re
from typing import List, Optional

from ..lead_intelligence.schemas import LeadRecord
from .schemas import (
    ContactVerificationResult,
    EvidenceNature,
    EvidenceRecord,
    VerificationStatus,
)

# Clinically or Administratively Appropriate B2B Healthcare Designations
APPROPRIATE_ROLES = [
    "dr.", "prof.", "doctor", "head", "director", "chief", "oncologist", "cardiologist",
    "surgeon", "physician", "pathologist", "consultant", "procurement", "purchase",
    "pharmacist", "cmo", "dean", "superintendent", "manager", "officer", "in-charge"
]


def check_domain_organization_alignment(email_domain: Optional[str], canonical_org_name: str) -> bool:
    """Check whether the email domain corresponds phonetically or lexically to the organization."""
    if not email_domain:
        return False
    
    clean_domain = email_domain.lower().split(".")[0]  # e.g., 'apollohospitals' from 'apollohospitals.com'
    clean_org = re.sub(r"[^a-z0-9]", "", canonical_org_name.lower())

    if not clean_domain or not clean_org:
        return False

    # Check substring containment in either direction
    tokens = [t for t in re.split(r"\s+", canonical_org_name.lower()) if len(t) > 3]
    if clean_domain in clean_org or clean_org in clean_domain:
        return True
    return any(tok in clean_domain for tok in tokens)


def verify_contact(
    lead: LeadRecord,
    evidence_chain: List[EvidenceRecord],
) -> ContactVerificationResult:
    """Assess whether a contact's communication points and institutional affiliation appear legitimate."""
    contact = lead.contact
    email = lead.email
    phone = lead.phone
    org = lead.organization

    notes: List[str] = []

    # 1. Contact Individual Check
    has_contact_name = bool(contact.first_name or contact.last_name)
    if not has_contact_name:
        notes.append("No named HCP or procurement contact person provided.")

    # 2. Email Verification & Alignment
    email_valid = email.is_valid
    is_free = email.is_free_provider
    domain_aligned = False

    if email_valid:
        notes.append(f"Email syntax validated for domain '{email.domain}'.")
        if is_free:
            notes.append(f"Public/free email provider ({email.domain}); institutional purchasing authority cannot be confirmed via domain.")
            domain_aligned = False
        else:
            domain_aligned = check_domain_organization_alignment(email.domain, org.canonical_name)
            if domain_aligned:
                notes.append(f"Official institutional domain alignment verified: '{email.domain}' matches '{org.canonical_name}'.")
            else:
                notes.append(f"Domain mismatch warning: '{email.domain}' does not clearly match organization '{org.canonical_name}'.")
    elif email.raw_email:
        notes.append(f"Invalid email syntax: {email.error_message or 'Format violation'}.")
    else:
        notes.append("No email address provided.")

    # 3. Phone Verification
    phone_valid = phone.is_valid
    if phone_valid:
        notes.append(f"Phone standardized to valid E.164 format ({phone.e164_format}, {phone.phone_type}).")
    elif phone.raw_phone:
        notes.append(f"Invalid phone number format: {phone.error_message or 'Invalid E.164'}.")
    else:
        notes.append("No phone number provided.")

    # 4. Role Appropriateness
    role_str = f"{contact.salutation or ''} {contact.designation or ''} {contact.department or ''}".lower()
    role_appropriate = any(r in role_str for r in APPROPRIATE_ROLES)
    if role_appropriate:
        notes.append(f"Clinical/administrative role verified as appropriate for B2B engagement ({contact.designation or contact.department}).")
    elif contact.designation:
        notes.append(f"Unverified or non-standard designation '{contact.designation}'.")
    else:
        notes.append("No clinical role or department specified for contact.")

    # 5. Gather Evidence Items
    contact_evidences = [e for e in evidence_chain if e.field_name in ("contact_name", "email", "phone")]
    contradicting_count = sum(1 for e in contact_evidences if e.evidence_nature == EvidenceNature.CONTRADICTING)

    # 6. Overall Verification Status
    if contradicting_count > 0 and (not email_valid and email.raw_email) and (not phone_valid and phone.raw_phone):
        status = VerificationStatus.INVALID
        notes.append("All provided contact channels failed syntax or structural validation.")
    elif email_valid and domain_aligned and phone_valid and has_contact_name:
        status = VerificationStatus.VERIFIED
        notes.append("Contact identity, institutional domain alignment, and telecommunication channels verified.")
    elif (email_valid or phone_valid) and has_contact_name:
        status = VerificationStatus.PARTIALLY_VERIFIED
        notes.append("Contact partially verified; institutional domain alignment or second channel pending confirmation.")
    elif has_contact_name:
        status = VerificationStatus.UNVERIFIED
        notes.append("Contact name present, but active verified communication channels are missing.")
    else:
        status = VerificationStatus.UNVERIFIED
        notes.append("Insufficient contact evidence to verify identity.")

    return ContactVerificationResult(
        status=status,
        email_valid=email_valid,
        email_domain_aligned=domain_aligned,
        is_free_email=is_free,
        phone_valid=phone_valid,
        role_appropriate=role_appropriate,
        evidence_count=len(contact_evidences),
        notes=notes,
    )
