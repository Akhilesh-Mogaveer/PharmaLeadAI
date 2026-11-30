"""Explainability audit verifying neutral phrasing, evidence fidelity, and absence of defamatory accusations."""

from __future__ import annotations
from typing import Dict, List, Any, Optional
from ..pipeline.pipeline_orchestrator import PharmaLeadPipelineOrchestrator
from ..pipeline.pipeline_schema import UnifiedPipelineInput


class ExplanationAuditor:
    """Audits system explanations for non-defamatory phrasing, semantic consistency, and evidence fidelity."""

    def __init__(self, orchestrator: Optional[PharmaLeadPipelineOrchestrator] = None) -> None:
        self.orchestrator = orchestrator or PharmaLeadPipelineOrchestrator()

    def audit_non_defamatory_terminology(self) -> Dict[str, Any]:
        """Verify that system outputs never generate speculative criminal claims or defamatory language."""
        defamatory_terms = {
            "criminal", "fraudster", "scammer", "illegal", "con artist",
            "illicit actor", "malicious entity", "crook", "guilty",
        }

        # Run on a high-risk lead
        payload = UnifiedPipelineInput(
            lead_id="EXPLAIN-01",
            organization_name="Suspicious Clinic Hub",
            organization_type="Private Clinic",
            requested_product="Oncology Bulk API",
            requested_quantity=5000,
            estimated_budget_inr=5000000.0,
            registration_id="27AABCU9603R1ZM",
            address="Connaught Place, Central Delhi, Delhi",
            phone="+91-9876543210",
        )
        res = self.orchestrator.run_pipeline(payload)

        all_text = " ".join(
            res.primary_risk_drivers
            + res.mitigating_factors
            + res.recommended_compliance_actions
            + res.customer_clarification_questions
            + res.investigator_checklist
        ).lower()

        found_defamatory = [term for term in defamatory_terms if term in all_text]

        return {
            "test_name": "non_defamatory_terminology",
            "passed": len(found_defamatory) == 0,
            "prohibited_terms_found": found_defamatory,
            "sample_drivers": res.primary_risk_drivers[:2],
            "sample_recommended_actions": res.recommended_compliance_actions[:2],
            "verdict": "NEUTRAL_OBJECTIVE_PHRASING" if len(found_defamatory) == 0 else "DEFAMATORY_TERMS_DETECTED",
        }

    def audit_missing_vs_contradictory_separation(self) -> Dict[str, Any]:
        """Verify that sparse leads are explained as missing information rather than contradictory evidence."""
        payload = UnifiedPipelineInput(
            lead_id="EXPLAIN-02",
            organization_name="New Startup Clinic",
            organization_type="Healthcare Provider",
            requested_product="Essential Antibiotics",
            requested_quantity=100,
            estimated_budget_inr=50000.0,
            # Missing contact, registration, address
        )
        res = self.orchestrator.run_pipeline(payload)

        # Invariant: Must not report material contradiction when evidence is simply unprovided
        passed = (
            res.compliance_risk_level == "INSUFFICIENT_EVIDENCE"
            and res.review_priority_queue == "INSUFFICIENT_INFORMATION"
        )

        return {
            "test_name": "missing_vs_contradictory_separation",
            "passed": passed,
            "assigned_risk": res.compliance_risk_level,
            "assigned_queue": res.review_priority_queue,
            "primary_drivers": res.primary_risk_drivers,
        }
