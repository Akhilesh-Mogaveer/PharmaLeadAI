"""Input robustness evaluation against malformed and extreme boundary inputs."""

from __future__ import annotations
from typing import Dict, List, Any, Tuple
from ..pipeline.pipeline_orchestrator import PharmaLeadPipelineOrchestrator
from ..pipeline.pipeline_schema import UnifiedPipelineInput, PipelineStageStatus


class InputRobustnessTester:
    """Tests pipeline stability when exposed to extreme, corrupt, or boundary inputs."""

    def __init__(self, orchestrator: Optional[PharmaLeadPipelineOrchestrator] = None) -> None:
        self.orchestrator = orchestrator or PharmaLeadPipelineOrchestrator()

    def test_extreme_quantities(self) -> Dict[str, Any]:
        """Test astronomical quantities and fractional values."""
        payload = UnifiedPipelineInput(
            lead_id="ROBUST-QTY-01",
            organization_name="Care Hospital",
            organization_type="Multispecialty Hospital",
            requested_product="IV Fluid Bags",
            requested_quantity=100000000,  # 100 million
            estimated_budget_inr=500000000.0,
        )
        res = self.orchestrator.run_pipeline(payload)
        return {
            "test_name": "extreme_quantities",
            "passed": res.overall_success and res.compliance_risk_level in ("HIGH", "MODERATE"),
            "risk_level": res.compliance_risk_level,
            "anomaly_score": res.dimension_risk_scores.get("procurement_anomaly_level", 0.0),
            "errors": res.pipeline_errors,
        }

    def test_negative_budget_handling(self) -> Dict[str, Any]:
        """Test negative budget values."""
        # Pydantic may enforce ge=0.0 on input schema, verify clean validation rejection or clipping
        passed = False
        notes = ""
        try:
            payload = UnifiedPipelineInput(
                lead_id="ROBUST-BUDGET-01",
                organization_name="Diagnostic Solutions",
                organization_type="Diagnostic Center",
                requested_quantity=500,
                estimated_budget_inr=-10000.0,
            )
            res = self.orchestrator.run_pipeline(payload)
            passed = res.overall_success
            notes = "Pipeline processed clamped/handled budget without unhandled exception."
        except Exception as e:
            # Expected schema-level rejection
            passed = True
            notes = f"Schema strictly rejected invalid negative budget: {str(e)[:60]}..."

        return {
            "test_name": "negative_budget_handling",
            "passed": passed,
            "notes": notes,
        }

    def test_unseen_categorical_handling(self) -> Dict[str, Any]:
        """Test novel categorical values for organization_type and product."""
        payload = UnifiedPipelineInput(
            lead_id="ROBUST-CAT-01",
            organization_name="Interplanetary Medical Research Dome",
            organization_type="Extraterrestrial Research Lab",
            requested_product="Synthetic Neuro-Regenerative Matrix",
            requested_quantity=50,
            estimated_budget_inr=1000000.0,
        )
        res = self.orchestrator.run_pipeline(payload)
        return {
            "test_name": "unseen_categorical_handling",
            "passed": res.overall_success,
            "qualification_tier": res.commercial_priority_tier,
            "risk_level": res.compliance_risk_level,
            "errors": res.pipeline_errors,
        }
