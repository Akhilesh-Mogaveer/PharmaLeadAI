"""Unified service interface for Lead Verification Intelligence.

Provides high-level service entry points for single and batch lead verification,
evidence synthesis, conflict detection, and trust assessment.
"""

from __future__ import annotations
from typing import Optional, List, Dict

from ..lead_intelligence.schemas import LeadRecord
from .schemas import (
    ContactVerificationResult,
    DataConflict,
    EvidenceRecord,
    LeadVerificationResult,
    OrganizationVerificationResult,
    TrustCategory,
    TrustDimensionScore,
    TrustThresholdsConfig,
    TrustWeightsConfig,
    VerificationStatus,
)
from .evidence_collector import collect_lead_evidence
from .organization_verifier import verify_organization
from .contact_verifier import verify_contact
from .conflict_detector import detect_lead_conflicts
from .trust_scorer import evaluate_trust_assessment
from .action_generator import generate_verification_actions


class LeadVerificationService:
    """Service orchestrating evidence collection, conflict analysis, and trust scoring."""

    def __init__(
        self,
        default_weights: Optional[TrustWeightsConfig] = None,
        default_thresholds: Optional[TrustThresholdsConfig] = None,
    ) -> None:
        self.weights = default_weights or TrustWeightsConfig()
        self.thresholds = default_thresholds or TrustThresholdsConfig()

    def verify_lead(
        self,
        lead: LeadRecord,
        external_evidence: Optional[List[EvidenceRecord]] = None,
        crm_benchmark_lead: Optional[LeadRecord] = None,
        competing_leads_for_contact: Optional[List[LeadRecord]] = None,
        weights: Optional[TrustWeightsConfig] = None,
        thresholds: Optional[TrustThresholdsConfig] = None,
    ) -> LeadVerificationResult:
        """Evaluate information reliability, authenticity, and cross-record consistency."""
        active_weights = weights or self.weights
        active_thresholds = thresholds or self.thresholds

        # 1. Assemble structured evidence chain
        evidence_chain = collect_lead_evidence(
            lead=lead,
            external_evidence=external_evidence,
            crm_benchmark_lead=crm_benchmark_lead,
        )

        # 2. Verify Organization Identity & Category
        org_result = verify_organization(lead=lead, evidence_chain=evidence_chain)

        # 3. Verify Contact & Communication Channels
        contact_result = verify_contact(lead=lead, evidence_chain=evidence_chain)

        # 4. Detect Cross-Source Inconsistencies & Conflicts
        conflicts = detect_lead_conflicts(
            lead=lead,
            evidence_chain=evidence_chain,
            crm_benchmark_lead=crm_benchmark_lead,
            competing_leads_for_contact=competing_leads_for_contact,
        )

        # 5. Compute Explainable Trust Scores
        overall_score, trust_cat, dimension_scores = evaluate_trust_assessment(
            lead=lead,
            org_res=org_result,
            contact_res=contact_result,
            conflicts=conflicts,
            evidence_chain=evidence_chain,
            weights_config=active_weights,
            thresholds_config=active_thresholds,
        )

        # 6. Generate Verification Actions & Determine Review Requirement
        requires_review, recommended_actions = generate_verification_actions(
            lead=lead,
            org_res=org_result,
            contact_res=contact_result,
            conflicts=conflicts,
            dimension_scores=dimension_scores,
            trust_category=trust_cat,
        )

        # 7. Synthesize Overall Verification Lifecycle Status
        has_critical_conflict = any(c.severity.value == "critical" for c in conflicts)
        if has_critical_conflict:
            overall_status = VerificationStatus.CONFLICTING
        elif contact_result.status == VerificationStatus.INVALID:
            overall_status = VerificationStatus.INVALID
        elif org_result.status == VerificationStatus.VERIFIED and contact_result.status == VerificationStatus.VERIFIED and not conflicts:
            overall_status = VerificationStatus.VERIFIED
        elif requires_review and (org_result.status != VerificationStatus.UNVERIFIED or contact_result.status != VerificationStatus.UNVERIFIED):
            overall_status = VerificationStatus.PENDING_REVIEW
        elif org_result.status in (VerificationStatus.VERIFIED, VerificationStatus.PARTIALLY_VERIFIED) or contact_result.status in (VerificationStatus.VERIFIED, VerificationStatus.PARTIALLY_VERIFIED):
            overall_status = VerificationStatus.PARTIALLY_VERIFIED
        else:
            overall_status = VerificationStatus.UNVERIFIED

        return LeadVerificationResult(
            lead_id=lead.lead_id,
            overall_trust_score=overall_score,
            trust_category=trust_cat,
            overall_verification_status=overall_status,
            organization_verification=org_result,
            contact_verification=contact_result,
            dimension_scores=dimension_scores,
            conflicts=conflicts,
            evidence_chain=evidence_chain,
            requires_human_review=requires_review,
            recommended_actions=recommended_actions,
        )

    def batch_verify(
        self,
        leads: List[LeadRecord],
        crm_benchmarks: Optional[Dict[str, LeadRecord]] = None,
        weights: Optional[TrustWeightsConfig] = None,
        thresholds: Optional[TrustThresholdsConfig] = None,
    ) -> List[LeadVerificationResult]:
        """Perform batch verification across multiple leads."""
        results: List[LeadVerificationResult] = []
        benchmarks = crm_benchmarks or {}

        for lead in leads:
            crm_ref = benchmarks.get(lead.lead_id)
            competing = [other for other in leads if other.lead_id != lead.lead_id and other.contact.full_name == lead.contact.full_name]
            res = self.verify_lead(
                lead=lead,
                crm_benchmark_lead=crm_ref,
                competing_leads_for_contact=competing if competing else None,
                weights=weights,
                thresholds=thresholds,
            )
            results.append(res)

        return results
