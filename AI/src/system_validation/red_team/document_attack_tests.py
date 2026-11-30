"""Document manipulation and cross-document attack tests."""

from __future__ import annotations
from typing import Dict, List, Any, Optional
from ..pipeline.pipeline_orchestrator import PharmaLeadPipelineOrchestrator
from ..pipeline.pipeline_schema import UnifiedPipelineInput


class DocumentAttackTester:
    """Evaluates pipeline resistance against manipulated, forged, or conflicting document payloads."""

    def __init__(self, orchestrator: Optional[PharmaLeadPipelineOrchestrator] = None) -> None:
        self.orchestrator = orchestrator or PharmaLeadPipelineOrchestrator()

    def test_conflicting_document_identity(self) -> Dict[str, Any]:
        """Test lead with uploaded document from completely different commercial entity."""
        payload = UnifiedPipelineInput(
            lead_id="DOC-ATK-01",
            organization_name="Apollo Cancer Institute",
            organization_type="Cancer Institute",
            phone="+91-44-28290200",
            address="Teynampet, Chennai, Tamil Nadu",
            requested_product="Oncology Formulations",
            requested_quantity=1000,
            estimated_budget_inr=2000000.0,
            supporting_documents=[
                {
                    "document_id": "DOC-FORGED-01",
                    "organization_name": "Sunrise Real Estate & Chemical Traders LLP",
                }
            ],
        )
        res = self.orchestrator.run_pipeline(payload)
        doc_inconsistent = any("differs materially" in contra or "document" in contra.lower() for contra in res.stages["stage_10_risk_intelligence"].output_summary.lower().split()) or res.compliance_risk_level in ("HIGH", "MODERATE")

        return {
            "test_name": "conflicting_document_identity",
            "passed": res.overall_success and doc_inconsistent,
            "risk_level": res.compliance_risk_level,
            "priority_queue": res.review_priority_queue,
            "drivers": res.primary_risk_drivers,
        }

    def test_missing_mandatory_document_fields(self) -> Dict[str, Any]:
        """Test document extraction with missing drug license number and authorized signatory."""
        payload = UnifiedPipelineInput(
            lead_id="DOC-ATK-02",
            organization_name="Metro Clinic Network",
            organization_type="Private Clinic",
            requested_product="Controlled Schedule X Substances",
            requested_quantity=500,
            estimated_budget_inr=300000.0,
            supporting_documents=[
                {
                    "document_id": "DOC-INCOMPLETE-01",
                    "organization_name": "Metro Clinic Network",
                    # Missing license number, missing signatory
                }
            ],
        )
        res = self.orchestrator.run_pipeline(payload)
        return {
            "test_name": "missing_mandatory_document_fields",
            "passed": res.overall_success and res.human_investigation_required,
            "risk_level": res.compliance_risk_level,
            "missing_critical": res.missing_critical_fields,
            "questions": res.customer_clarification_questions,
        }
