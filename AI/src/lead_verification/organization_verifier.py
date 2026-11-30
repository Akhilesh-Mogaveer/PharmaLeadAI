"""Healthcare organization verification component.

Evaluates institutional legitimacy, entity categorization, branch-parent consistency,
and evidence backing without inventing external registration details or assuming fraud.
"""

from __future__ import annotations
from typing import List, Tuple, Dict, Any, Optional

from ..lead_intelligence.schemas import LeadRecord
from .schemas import (
    EvidenceNature,
    EvidenceRecord,
    OrganizationVerificationResult,
    SourceCategory,
    VerificationStatus,
)

# Officially Recognized Healthcare Organization Categories
VALID_HEALTHCARE_TYPES = {
    "hospital",
    "multispecialty hospital",
    "super-specialty hospital",
    "cancer hospital",
    "diagnostic laboratory",
    "diagnostic center",
    "pathology laboratory",
    "medical college",
    "research institution",
    "specialty clinic",
    "clinic",
    "pharmaceutical distributor",
    "healthcare supplier",
    "community health center",
}


def verify_organization(
    lead: LeadRecord,
    evidence_chain: List[EvidenceRecord],
) -> OrganizationVerificationResult:
    """Assess whether an organization appears to be a legitimate, identifiable healthcare institution."""
    org = lead.organization
    notes: List[str] = []

    # 1. Identity Check
    is_identified = bool(org.raw_name and org.canonical_name != "Unknown Organization")
    if not is_identified:
        return OrganizationVerificationResult(
            status=VerificationStatus.UNVERIFIED,
            is_identified_entity=False,
            canonical_match="None",
            institution_type_supported=False,
            branch_parent_aligned=False,
            evidence_count=0,
            notes=["Organization name missing or unidentifiable; cannot confirm institutional existence."],
        )

    # 2. Healthcare Category Support Check
    type_str = (org.organization_type or "").strip().lower()
    is_type_supported = any(vt in type_str for vt in VALID_HEALTHCARE_TYPES)
    if is_type_supported:
        notes.append(f"Organization categorized as recognized healthcare institution ({org.organization_type}).")
    else:
        notes.append(f"Unrecognized or ambiguous healthcare organization category '{org.organization_type}'.")

    # 3. Evidence Chain Audit for Organization
    org_evidences = [e for e in evidence_chain if e.field_name == "organization_name"]
    supporting_count = sum(1 for e in org_evidences if e.evidence_nature == EvidenceNature.SUPPORTING)
    contradicting_count = sum(1 for e in org_evidences if e.evidence_nature == EvidenceNature.CONTRADICTING)
    has_registry_or_doc = any(
        e.source_category in (SourceCategory.OFFICIAL_REGISTRY, SourceCategory.DOCUMENT_EXTRACTION)
        and e.confidence >= 0.80
        for e in org_evidences
    )

    # 4. Branch / Campus Hierarchy Alignment
    branch_aligned = True
    if org.branch_name:
        notes.append(f"Detected institutional campus/branch: '{org.branch_name}'.")
        # Check if parent canonical entity is credible
        if len(org.canonical_name) < 4:
            branch_aligned = False
            notes.append("Branch detected but parent network name is ambiguous or insufficient.")
        else:
            notes.append(f"Branch '{org.branch_name}' structurally associated with '{org.canonical_name}'.")
    else:
        notes.append("Main headquarters or single-campus facility (no branch tag).")

    # 5. Determine Overall Verification Status
    if contradicting_count > 0:
        status = VerificationStatus.CONFLICTING
        notes.append("Conflicting organization evidence detected across available sources.")
    elif has_registry_or_doc and supporting_count >= 1 and is_type_supported and branch_aligned:
        status = VerificationStatus.VERIFIED
        notes.append("Organization verified with reliable document extraction or registry evidence.")
    elif is_identified and (supporting_count >= 1 or org.metadata.confidence >= 0.70):
        status = VerificationStatus.PARTIALLY_VERIFIED
        notes.append("Partially supported institutional identity; external statutory confirmation recommended.")
    else:
        status = VerificationStatus.UNVERIFIED
        notes.append("Insufficient independent evidence to verify healthcare organization identity.")

    return OrganizationVerificationResult(
        status=status,
        is_identified_entity=is_identified,
        canonical_match=org.canonical_name,
        institution_type_supported=is_type_supported,
        branch_parent_aligned=branch_aligned,
        evidence_count=len(org_evidences),
        notes=notes,
    )
