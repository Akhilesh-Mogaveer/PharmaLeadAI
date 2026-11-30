"""Prescriptive verification action generator.

Produces actionable, prioritized next steps to resolve data conflicts,
acquire missing institutional evidence, and verify communication authenticity.
"""

from __future__ import annotations
from typing import List, Dict

from ..lead_intelligence.schemas import LeadRecord
from .schemas import (
    ContactVerificationResult,
    DataConflict,
    OrganizationVerificationResult,
    TrustCategory,
    TrustDimensionScore,
)


def generate_verification_actions(
    lead: LeadRecord,
    org_res: OrganizationVerificationResult,
    contact_res: ContactVerificationResult,
    conflicts: List[DataConflict],
    dimension_scores: Dict[str, TrustDimensionScore],
    trust_category: TrustCategory,
) -> Tuple[bool, List[str]]:
    """Synthesize conflict resolutions, evidence deficits, and data verification next steps."""
    actions: List[str] = []
    requires_human_review = False

    # 1. Action on Conflicts
    if conflicts:
        requires_human_review = True
        for c in conflicts:
            actions.append(f"Resolve conflict in '{c.field_name}': {c.suggested_resolution}")

    # 2. Organization Actions
    if org_res.status.value in ("unverified", "partially_verified"):
        if not org_res.is_identified_entity:
            actions.append("Obtain official hospital or business legal registration document.")
            requires_human_review = True
        else:
            actions.append(
                f"Confirm organization registration or clinical licensing status for '{org_res.canonical_match}'."
            )

    # 3. Contact Actions
    if contact_res.is_free_email:
        actions.append(
            f"Request official institutional domain email (currently using public provider '@{lead.email.domain}')."
        )
    elif not contact_res.email_valid and lead.email.raw_email:
        actions.append("Correct invalid email address syntax and verify active electronic mailbox.")
        requires_human_review = True
    elif not contact_res.email_valid:
        actions.append("Capture authorized institutional email address for formal quotation.")

    if not contact_res.phone_valid and lead.phone.raw_phone:
        actions.append("Correct invalid telephone number and capture standard E.164 mobile/landline.")
    elif not contact_res.phone_valid:
        actions.append("Request direct department or HCP telephone contact.")

    if not contact_res.role_appropriate:
        actions.append("Confirm contact's clinical designation or request an authorized procurement officer.")

    # 4. Domain Alignment Action
    domain_dim = dimension_scores.get("domain_alignment")
    if domain_dim and domain_dim.raw_score <= 40.0:
        actions.append(
            f"Audit domain mismatch: verify affiliation between domain '@{lead.email.domain}' and '{lead.organization.canonical_name}'."
        )
        requires_human_review = True

    # 5. Low Trust / Insufficient Evidence Fallback
    if trust_category == TrustCategory.INSUFFICIENT_EVIDENCE:
        actions.append("Insufficient evidence: collect hospital website, phone, and clinical specialty before sales assignment.")
        requires_human_review = True
    elif trust_category == TrustCategory.LOW_TRUST:
        actions.append("Send record for manual compliance review before issuing any commercial proposal.")
        requires_human_review = True

    # 6. Default Positive Next Step if No Deficits Detected
    if not actions:
        actions.append("Verification complete: identity and communication channels confirmed; proceed with sales assignment.")

    # Deduplicate while preserving sequence
    deduped: List[str] = []
    seen = set()
    for act in actions:
        if act not in seen:
            seen.add(act)
            deduped.append(act)

    return requires_human_review, deduped
