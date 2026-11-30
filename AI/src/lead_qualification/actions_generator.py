"""Prescriptive action recommendation engine for lead qualification.

Synthesizes multi-factor scoring outcomes, evidence-gap audit results, and verification
lifecycle states to formulate practical commercial and data-enrichment next steps.
"""

from __future__ import annotations
from typing import List, Dict, Optional

from ..lead_intelligence.schemas import (
    LeadRecord,
    EvidenceGapReport,
    VerificationStatus,
    ProvenanceType,
)
from .schemas import (
    FactorScore,
    PriorityCategory,
    QualificationContext,
)


def generate_recommended_actions(
    lead: LeadRecord,
    factors: Dict[str, FactorScore],
    overall_score: float,
    priority: PriorityCategory,
    gap_report: EvidenceGapReport,
    context: Optional[QualificationContext] = None,
) -> List[str]:
    """Generate prioritized, actionable next steps based on scoring and data status."""
    actions: List[str] = []

    # 1. Immediate Flag: Conflicting Data Review
    if context and context.conflicting_data_notes:
        actions.append(
            f"Review conflicting information before field outreach: {context.conflicting_data_notes}."
        )

    # 2. Human Verification Requirement Gate
    if gap_report.requires_human_verification:
        if gap_report.provenance_risks:
            actions.append(
                f"Perform manual verification on OCR-derived fields: {'; '.join(gap_report.provenance_risks[:2])}."
            )
        else:
            actions.append("Conduct human verification on low-confidence contact/organization details.")

    # 3. Factor-Specific Prescriptions
    # Organization factor
    org_factor = factors.get("organization_relevance")
    if org_factor and org_factor.status == "Unknown / Insufficient Evidence":
        actions.append("Obtain missing institutional information: verify hospital registration and legal entity type.")

    # Product factor
    prod_factor = factors.get("product_relevance")
    if prod_factor and prod_factor.status == "Unknown / Insufficient Evidence":
        actions.append("Confirm product requirements: ascertain specific pharmaceutical molecule, indication, or diagnostic kit needed.")

    # Purchase Intent factor
    intent_factor = factors.get("purchase_intent")
    if intent_factor and intent_factor.status == "Unknown / Insufficient Evidence":
        actions.append("Contact the procurement department: identify tender schedule, formulary committee review, and purchase timeline.")

    # Business Potential factor
    pot_factor = factors.get("business_potential")
    if pot_factor and pot_factor.status == "Unknown / Insufficient Evidence":
        actions.append("Estimate annual procurement volume: request bed count or clinical patient load to project deal potential.")

    # Geographic factor
    geo_factor = factors.get("geographic_fit")
    if geo_factor and geo_factor.status == "Unknown / Insufficient Evidence":
        actions.append("Clarify hospital branch location and assign to appropriate regional sales territory.")

    # 4. Strategic Commercial Next Steps by Priority
    if priority == PriorityCategory.HIGH:
        if not (context and context.decision_maker_identified):
            actions.append(
                "High commercial opportunity: identify Key Opinion Leader (KOL) and Hospital Procurement Head for executive introduction."
            )
        else:
            actions.append(
                "High commercial priority: schedule expedited on-site product presentation and tender dossier delivery."
            )
    elif priority == PriorityCategory.MEDIUM:
        actions.append(
            "Medium priority: schedule routine technical follow-up and share product monographs / clinical validation studies."
        )
    else:  # LOW
        actions.append(
            "Low priority / exploratory inquiry: route to digital nurturing campaign and monitor for future tender activity."
        )

    # Deduplicate actions while preserving order
    deduped: List[str] = []
    seen = set()
    for act in actions:
        if act not in seen:
            seen.add(act)
            deduped.append(act)

    return deduped
