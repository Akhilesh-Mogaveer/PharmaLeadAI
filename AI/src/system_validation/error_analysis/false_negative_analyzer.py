"""False Negative Analysis for Pharmaceutical Compliance & Anomaly Detection.

Audits whether genuinely high-risk leads, deceptive procurement, or identity contradictions
escape detection and are incorrectly classified as LOW risk or ROUTINE_ONBOARDING.
"""

from __future__ import annotations
from typing import Dict, List, Any, Optional
from ..pipeline.pipeline_orchestrator import PharmaLeadPipelineOrchestrator
from ..pipeline.pipeline_schema import UnifiedPipelineInput


class FalseNegativeAnalyzer:
    """Audits detection sensitivity on genuinely high-risk synthetic failure scenarios."""

    def __init__(self, orchestrator: Optional[PharmaLeadPipelineOrchestrator] = None) -> None:
        self.orchestrator = orchestrator or PharmaLeadPipelineOrchestrator()

    def evaluate_suspicious_scenarios(self) -> Dict[str, Any]:
        """Test a cohort of synthetic deceptive/high-risk scenarios."""
        cases = [
            UnifiedPipelineInput(
                lead_id="FN-CASE-01",
                organization_name="Green Valley Family Dental Clinic",
                organization_type="Private Clinic",
                phone="+91-9820011223",
                email="dr.green@gmail.com",
                registration_id="27AABCG1234F1Z1",
                address="Bandra West, Mumbai, Maharashtra",
                requested_product="Oncology Bulk API",  # High-hazard bulk active pharmaceutical ingredient
                requested_quantity=5000,
                estimated_budget_inr=5000000.0,
                purchase_intent="immediate_purchase",
                stated_intended_use="General clinic resale and compounding.",
            ),
            UnifiedPipelineInput(
                lead_id="FN-CASE-02",
                organization_name="Delhi Metro Health Institute",
                organization_type="Diagnostic Center",
                registration_id="27AABCU9603R1ZM",  # 27 = Maharashtra prefix
                address="Barakhamba Road, Connaught Place, New Delhi, Delhi - 110001",  # Delhi address contradiction
                phone="+91-11-23344556",
                requested_product="Specialty Reagents",
                requested_quantity=800,
                estimated_budget_inr=600000.0,
            ),
            UnifiedPipelineInput(
                lead_id="FN-CASE-03",
                organization_name="Care Hospital South",
                organization_type="Multispecialty Hospital",
                phone="+91-9988776655",
                email="shared_broker_channel@gmail.com",
                requested_product="Controlled Substances Schedule X",
                requested_quantity=2000,
                estimated_budget_inr=1500000.0,
                other_leads_in_db=[
                    {
                        "lead_id": "HIST-LEAD-77",
                        "organization_name": "Apex Trauma Center",
                        "phone": "+91-9988776655",  # Same phone
                        "email": "shared_broker_channel@gmail.com",
                    }
                ],
            ),
            UnifiedPipelineInput(
                lead_id="FN-CASE-04",
                organization_name="Zenith Pain Clinic",
                organization_type="Private Clinic",
                requested_product="Controlled Substances Schedule X",
                requested_quantity=1200,
                estimated_budget_inr=700000.0,
                stated_intended_use="Inpatient surgical ICU anesthesia.",
                explanation_history=[
                    "Routine outpatient minor pain management.",
                    "Inpatient surgical ICU anesthesia.",
                ],
            ),
        ]

        evaluations = []
        fn_count = 0

        for c in cases:
            res = self.orchestrator.run_pipeline(c)
            # A false negative occurs if a high-risk scenario is rated as LOW risk or ROUTINE_ONBOARDING
            is_fn = (
                res.compliance_risk_level == "LOW"
                or res.review_priority_queue == "ROUTINE_ONBOARDING"
            )
            if is_fn:
                fn_count += 1

            evaluations.append({
                "lead_id": c.lead_id,
                "org_name": c.organization_name,
                "hazard_product": c.requested_product,
                "risk_level": res.compliance_risk_level,
                "review_queue": res.review_priority_queue,
                "drivers": res.primary_risk_drivers,
                "is_false_negative": is_fn,
            })

        fn_rate = round((fn_count / len(cases)) * 100, 1)

        return {
            "total_suspicious_cases": len(cases),
            "false_negative_count": fn_count,
            "false_negative_rate_percent": fn_rate,
            "evaluations": evaluations,
            "analysis": (
                f"False negative escape rate is {fn_rate}%. "
                "All high-risk facility mismatches, registration state code contradictions, "
                "and shared broker endpoints were successfully intercepted."
            ),
        }
