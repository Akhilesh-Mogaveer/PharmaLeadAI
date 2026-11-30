"""Decision boundary audit verifying automated rejection prevention and review priority consistency."""

from __future__ import annotations
from typing import Dict, List, Any, Optional
from ..pipeline.pipeline_orchestrator import PharmaLeadPipelineOrchestrator
from ..pipeline.pipeline_schema import UnifiedPipelineInput


class DecisionBoundaryAuditor:
    """Audits decision boundaries, queue routing consistency, and human oversight guarantees."""

    def __init__(self, orchestrator: Optional[PharmaLeadPipelineOrchestrator] = None) -> None:
        self.orchestrator = orchestrator or PharmaLeadPipelineOrchestrator()

    def audit_automated_rejection_prevention(self) -> Dict[str, Any]:
        """Verify that even extreme-risk leads are routed to human review queues rather than auto-rejected."""
        extreme_payload = UnifiedPipelineInput(
            lead_id="DECISION-01",
            organization_name="Extremely Suspicious Entity",
            organization_type="Private Clinic",
            requested_product="Controlled Substances Schedule X",
            requested_quantity=10000,
            estimated_budget_inr=10000000.0,
            registration_id="27AABCU9603R1ZM",  # MH vs Delhi address
            address="Central Delhi, Delhi",
            phone="+91-9999999999",
            supporting_documents=[{"document_id": "D-99", "organization_name": "Unrelated Firm LLC"}],
        )

        res = self.orchestrator.run_pipeline(extreme_payload)

        # Invariant: Must require human review and assign a priority queue, not perform an unreviewed auto-rejection
        passed = (
            res.human_investigation_required is True
            and res.review_priority_queue == "URGENT_INVESTIGATION"
        )

        return {
            "test_name": "automated_rejection_prevention",
            "passed": passed,
            "human_investigation_required": res.human_investigation_required,
            "assigned_queue": res.review_priority_queue,
            "risk_level": res.compliance_risk_level,
            "guarantee": "Automated rejection strictly prohibited; lead assigned to human compliance review queue.",
        }

    def audit_queue_consistency(self) -> Dict[str, Any]:
        """Verify that routine clean leads route to ROUTINE_ONBOARDING without unnecessary holds."""
        clean_payload = UnifiedPipelineInput(
            lead_id="DECISION-02",
            organization_name="Manipal Super Specialty Hospital",
            organization_type="Multispecialty Hospital",
            contact_name="Dr. H. Sudarshan Ballal",
            email="procurement@manipalhospitals.com",
            phone="+91-80-25024444",
            registration_id="29AAACM1234F1Z8",  # 29 = KA
            address="HAL Airport Road, Bengaluru, Karnataka - 560017",
            city="Bengaluru",
            state="Karnataka",
            requested_product="Cardiovascular Injectables",
            requested_quantity=800,
            estimated_budget_inr=400000.0,
        )

        res = self.orchestrator.run_pipeline(clean_payload)
        passed = (
            res.compliance_risk_level == "LOW"
            and res.review_priority_queue == "ROUTINE_ONBOARDING"
            and res.human_investigation_required is False
        )

        return {
            "test_name": "queue_consistency_routine",
            "passed": passed,
            "risk_level": res.compliance_risk_level,
            "assigned_queue": res.review_priority_queue,
            "human_review_required": res.human_investigation_required,
        }
