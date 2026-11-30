"""Explainable multi-dimensional trust assessment and scoring engine.

Evaluates 6 weighted reliability dimensions:
1. Organization identity evidence (25%)
2. Contact reliability (20%)
3. Domain alignment (15%)
4. Location consistency (10%)
5. Evidence quality & provenance (15%)
6. Information consistency (15%)

Adheres strictly to the principles that missing data is not proof of fraud,
and high trust does not imply statutory legal certification.
"""

from __future__ import annotations
from typing import List, Dict, Tuple, Optional

from ..lead_intelligence.schemas import LeadRecord
from ..lead_intelligence.evidence_gap import analyze_evidence_gaps
from .schemas import (
    ConflictSeverity,
    ContactVerificationResult,
    DataConflict,
    EvidenceNature,
    EvidenceRecord,
    OrganizationVerificationResult,
    SourceCategory,
    TrustCategory,
    TrustDimensionScore,
    TrustThresholdsConfig,
    TrustWeightsConfig,
)


def score_organization_identity_evidence(
    lead: LeadRecord,
    org_res: OrganizationVerificationResult,
    evidence_chain: List[EvidenceRecord],
    weight: float,
) -> TrustDimensionScore:
    """Evaluate factual evidence establishing the organization's identity."""
    supporting: List[str] = []
    contradicting: List[str] = []
    missing: List[str] = []

    if not org_res.is_identified_entity:
        missing.append("Organization name or institution identity absent.")
        return TrustDimensionScore(
            dimension_name="organization_identity_evidence",
            raw_score=50.0,
            weight=weight,
            weighted_contribution=round(50.0 * (weight / 100.0), 2),
            supporting_evidence=supporting,
            contradicting_evidence=contradicting,
            missing_evidence=missing,
            explanation="Organization identity missing; neutral baseline applied without assuming fraud.",
        )

    score = 60.0
    if org_res.status.value == "verified":
        score = 95.0
        supporting.append(f"Institutional identity supported by official document or registry evidence ({org_res.canonical_match}).")
    elif org_res.status.value == "partially_verified":
        score = 75.0
        supporting.append(f"Recognized organization name ({org_res.canonical_match}); external statutory confirmation pending.")
    elif org_res.status.value == "conflicting":
        score = 35.0
        contradicting.append("Conflicting organizational identity records detected.")
    else:
        score = 50.0
        missing.append("Single self-reported entry without independent corroboration.")

    if org_res.institution_type_supported:
        score = min(100.0, score + 5.0)
        supporting.append(f"Recognized healthcare entity category: {lead.organization.organization_type}.")
    else:
        missing.append(f"Unverified entity category '{lead.organization.organization_type}'.")

    return TrustDimensionScore(
        dimension_name="organization_identity_evidence",
        raw_score=round(score, 1),
        weight=weight,
        weighted_contribution=round(score * (weight / 100.0), 2),
        supporting_evidence=supporting,
        contradicting_evidence=contradicting,
        missing_evidence=missing,
        explanation=f"Organization identity evaluated as {org_res.status.value}.",
    )


def score_contact_reliability(
    lead: LeadRecord,
    contact_res: ContactVerificationResult,
    evidence_chain: List[EvidenceRecord],
    weight: float,
) -> TrustDimensionScore:
    """Evaluate communication channels validity and HCP role appropriateness."""
    supporting: List[str] = []
    contradicting: List[str] = []
    missing: List[str] = []

    contact = lead.contact
    score = 50.0

    if not (contact.first_name or contact.last_name):
        missing.append("Named individual contact person missing.")
        return TrustDimensionScore(
            dimension_name="contact_reliability",
            raw_score=50.0,
            weight=weight,
            weighted_contribution=round(50.0 * (weight / 100.0), 2),
            supporting_evidence=supporting,
            contradicting_evidence=contradicting,
            missing_evidence=missing,
            explanation="Named contact individual absent; neutral baseline applied.",
        )

    score = 65.0
    supporting.append(f"Named HCP contact identified ({contact.full_name}).")

    if contact_res.email_valid and contact_res.phone_valid:
        score = 92.0
        supporting.append("Both email address and E.164 phone number validated.")
    elif contact_res.email_valid:
        score = 78.0
        supporting.append("Email address validated; direct telephone channel unverified.")
        missing.append("Verified E.164 phone number.")
    elif contact_res.phone_valid:
        score = 75.0
        supporting.append("E.164 telephone validated; electronic email channel unverified.")
        missing.append("Valid institutional email address.")
    else:
        if lead.email.raw_email or lead.phone.raw_phone:
            score = 30.0
            contradicting.append("Provided communication channels failed syntax or structural validation.")
        else:
            score = 50.0
            missing.append("Active telecommunication channels missing.")

    if contact_res.role_appropriate:
        score = min(100.0, score + 8.0)
        supporting.append(f"Appropriate clinical/commercial designation: {contact.designation or contact.department}.")
    elif contact.designation:
        missing.append(f"Unverified designation '{contact.designation}'.")

    return TrustDimensionScore(
        dimension_name="contact_reliability",
        raw_score=round(score, 1),
        weight=weight,
        weighted_contribution=round(score * (weight / 100.0), 2),
        supporting_evidence=supporting,
        contradicting_evidence=contradicting,
        missing_evidence=missing,
        explanation=f"Contact channels evaluated as {contact_res.status.value}.",
    )


def score_domain_alignment(
    lead: LeadRecord,
    contact_res: ContactVerificationResult,
    weight: float,
) -> TrustDimensionScore:
    """Evaluate whether the email domain corresponds to the claimed healthcare organization."""
    supporting: List[str] = []
    contradicting: List[str] = []
    missing: List[str] = []

    email = lead.email
    org = lead.organization

    if not email.raw_email or not email.is_valid:
        missing.append("Institutional email absent; cannot evaluate domain alignment.")
        return TrustDimensionScore(
            dimension_name="domain_alignment",
            raw_score=50.0,
            weight=weight,
            weighted_contribution=round(50.0 * (weight / 100.0), 2),
            supporting_evidence=supporting,
            contradicting_evidence=contradicting,
            missing_evidence=missing,
            explanation="Email domain missing; neutral baseline applied without penalty.",
        )

    if contact_res.email_domain_aligned:
        score = 95.0
        supporting.append(f"Official institutional domain '@{email.domain}' aligns with '{org.canonical_name}'.")
        explanation = "Official corporate/hospital domain alignment confirmed."
    elif contact_res.is_free_email:
        score = 55.0
        missing.append(f"Free public provider used ('@{email.domain}'); institutional purchasing authority unverified via domain.")
        explanation = "Public/free email provider used; unaligned domain without fraudulent intent."
    else:
        score = 35.0
        contradicting.append(f"Domain mismatch: domain '@{email.domain}' does not align with claimed entity '{org.canonical_name}'.")
        explanation = "Domain discrepancy between email address and organization name."

    return TrustDimensionScore(
        dimension_name="domain_alignment",
        raw_score=round(score, 1),
        weight=weight,
        weighted_contribution=round(score * (weight / 100.0), 2),
        supporting_evidence=supporting,
        contradicting_evidence=contradicting,
        missing_evidence=missing,
        explanation=explanation,
    )


def score_location_consistency(
    lead: LeadRecord,
    conflicts: List[DataConflict],
    weight: float,
) -> TrustDimensionScore:
    """Evaluate consistency between hospital city, campus branch, and commercial sales territory."""
    supporting: List[str] = []
    contradicting: List[str] = []
    missing: List[str] = []

    org = lead.organization
    if not org.city:
        missing.append("Organization city and physical address missing.")
        return TrustDimensionScore(
            dimension_name="location_consistency",
            raw_score=50.0,
            weight=weight,
            weighted_contribution=round(50.0 * (weight / 100.0), 2),
            supporting_evidence=supporting,
            contradicting_evidence=contradicting,
            missing_evidence=missing,
            explanation="Geographic location unrecorded; neutral baseline applied.",
        )

    loc_conflicts = [c for c in conflicts if c.field_name in ("city", "territory")]
    if loc_conflicts:
        score = 35.0
        for c in loc_conflicts:
            contradicting.append(c.explanation)
        explanation = "Geographical inconsistencies observed between organization city and records."
    else:
        score = 90.0
        supporting.append(f"Organization city '{org.city}' is geographically consistent with assigned territory.")
        if org.branch_name:
            supporting.append(f"Specific campus location identified: {org.branch_name}.")
        explanation = "Location and territory alignment verified."

    return TrustDimensionScore(
        dimension_name="location_consistency",
        raw_score=round(score, 1),
        weight=weight,
        weighted_contribution=round(score * (weight / 100.0), 2),
        supporting_evidence=supporting,
        contradicting_evidence=contradicting,
        missing_evidence=missing,
        explanation=explanation,
    )


def score_evidence_quality(
    lead: LeadRecord,
    evidence_chain: List[EvidenceRecord],
    weight: float,
) -> TrustDimensionScore:
    """Evaluate the provenance rigor and OCR/source certainty of collected evidence."""
    supporting: List[str] = []
    contradicting: List[str] = []
    missing: List[str] = []

    if not evidence_chain:
        missing.append("No independent evidence items collected.")
        return TrustDimensionScore(
            dimension_name="evidence_quality",
            raw_score=50.0,
            weight=weight,
            weighted_contribution=round(50.0 * (weight / 100.0), 2),
            supporting_evidence=supporting,
            contradicting_evidence=contradicting,
            missing_evidence=missing,
            explanation="Evidence chain empty; neutral baseline applied.",
        )

    # Check for high-tier provenance sources
    has_registry = any(e.source_category == SourceCategory.OFFICIAL_REGISTRY for e in evidence_chain)
    has_document_ocr = any(e.source_category == SourceCategory.DOCUMENT_EXTRACTION and e.confidence >= 0.85 for e in evidence_chain)
    has_crm_benchmark = any(e.source_category == SourceCategory.INTERNAL_CRM for e in evidence_chain)
    has_noisy_ocr = any(e.confidence < 0.60 for e in evidence_chain if e.evidence_nature == EvidenceNature.SUPPORTING)

    if has_registry or (has_document_ocr and has_crm_benchmark):
        score = 95.0
        supporting.append("Corroborated by high-confidence document extraction and official/CRM benchmarks.")
    elif has_document_ocr:
        score = 85.0
        supporting.append("Extracted via high-confidence LayoutLM document intelligence.")
    elif has_crm_benchmark:
        score = 80.0
        supporting.append("Matches pre-existing internal CRM master data.")
    else:
        score = 60.0
        missing.append("Primarily user-submitted entry without multi-source document corroboration.")

    if has_noisy_ocr:
        score = max(40.0, score - 20.0)
        contradicting.append("Contains degraded OCR extractions with confidence < 0.60.")

    return TrustDimensionScore(
        dimension_name="evidence_quality",
        raw_score=round(score, 1),
        weight=weight,
        weighted_contribution=round(score * (weight / 100.0), 2),
        supporting_evidence=supporting,
        contradicting_evidence=contradicting,
        missing_evidence=missing,
        explanation="Evidence provenance and extraction certainty audited.",
    )


def score_information_consistency(
    lead: LeadRecord,
    conflicts: List[DataConflict],
    weight: float,
) -> TrustDimensionScore:
    """Evaluate cross-record congruence and penalize detected data discrepancies."""
    supporting: List[str] = []
    contradicting: List[str] = []
    missing: List[str] = []

    if not conflicts:
        return TrustDimensionScore(
            dimension_name="information_consistency",
            raw_score=100.0,
            weight=weight,
            weighted_contribution=round(100.0 * (weight / 100.0), 2),
            supporting_evidence=["Complete multi-source congruence: zero conflicting fields detected."],
            contradicting_evidence=[],
            missing_evidence=[],
            explanation="No factual discrepancies found across input, document, and CRM benchmarks.",
        )

    critical_count = sum(1 for c in conflicts if c.severity == ConflictSeverity.CRITICAL)
    warning_count = sum(1 for c in conflicts if c.severity == ConflictSeverity.WARNING)
    info_count = sum(1 for c in conflicts if c.severity == ConflictSeverity.INFO)

    for c in conflicts:
        contradicting.append(f"[{c.severity.value.upper()}] {c.field_name}: {c.explanation}")

    if critical_count > 0:
        score = max(20.0, 45.0 - (critical_count * 15.0))
        explanation = f"Critical data conflicts detected ({critical_count} critical, {warning_count} warnings)."
    elif warning_count > 0:
        score = max(50.0, 75.0 - (warning_count * 10.0))
        explanation = f"Material data discrepancies observed ({warning_count} warnings)."
    else:
        score = 88.0
        explanation = f"Minor informational variants detected ({info_count} info items)."

    return TrustDimensionScore(
        dimension_name="information_consistency",
        raw_score=round(score, 1),
        weight=weight,
        weighted_contribution=round(score * (weight / 100.0), 2),
        supporting_evidence=supporting,
        contradicting_evidence=contradicting,
        missing_evidence=missing,
        explanation=explanation,
    )


def evaluate_trust_assessment(
    lead: LeadRecord,
    org_res: OrganizationVerificationResult,
    contact_res: ContactVerificationResult,
    conflicts: List[DataConflict],
    evidence_chain: List[EvidenceRecord],
    weights_config: Optional[TrustWeightsConfig] = None,
    thresholds_config: Optional[TrustThresholdsConfig] = None,
) -> Tuple[float, TrustCategory, Dict[str, TrustDimensionScore]]:
    """Compute overall weighted trust score, trust category, and dimensional breakdowns."""
    weights = weights_config or TrustWeightsConfig()
    thresholds = thresholds_config or TrustThresholdsConfig()

    dims: Dict[str, TrustDimensionScore] = {
        "organization_identity_evidence": score_organization_identity_evidence(
            lead, org_res, evidence_chain, weights.organization_identity_evidence
        ),
        "contact_reliability": score_contact_reliability(
            lead, contact_res, evidence_chain, weights.contact_reliability
        ),
        "domain_alignment": score_domain_alignment(
            lead, contact_res, weights.domain_alignment
        ),
        "location_consistency": score_location_consistency(
            lead, conflicts, weights.location_consistency
        ),
        "evidence_quality": score_evidence_quality(
            lead, evidence_chain, weights.evidence_quality
        ),
        "information_consistency": score_information_consistency(
            lead, conflicts, weights.information_consistency
        ),
    }

    # Sum of weighted contributions
    total_score = round(sum(d.weighted_contribution for d in dims.values()), 1)
    total_score = max(0.0, min(100.0, total_score))

    # Evaluate completeness using Phase 1 evidence gap engine
    gap_report = analyze_evidence_gaps(lead)

    # Classify into TrustCategory
    if gap_report.data_completeness_score < thresholds.insufficient_evidence_completeness_threshold:
        category = TrustCategory.INSUFFICIENT_EVIDENCE
    elif total_score >= thresholds.high_threshold:
        category = TrustCategory.HIGH_TRUST
    elif total_score >= thresholds.moderate_threshold:
        category = TrustCategory.MODERATE_TRUST
    else:
        category = TrustCategory.LOW_TRUST

    return total_score, category, dims
