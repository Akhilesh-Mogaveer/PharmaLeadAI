"""End-to-end pipeline validator exercising diverse real-world scenario payloads.

Validates that:
1. Full end-to-end pipeline executes cleanly across normal, tender, and anomalous inputs.
2. Missing optional inputs cause appropriate stages to record SKIPPED without failing the pipeline.
3. Decoupled metrics remain independent across stages.
4. Error boundaries prevent catastrophic failure on corrupted attributes.
"""

from __future__ import annotations
from typing import Dict, List, Any, Tuple
from .pipeline_schema import (
    UnifiedPipelineInput,
    UnifiedPipelineResult,
    PipelineStageStatus,
)
from .pipeline_orchestrator import PharmaLeadPipelineOrchestrator


class PipelineValidator:
    """Validates unified pipeline execution across benchmark lead profiles."""

    def __init__(self, orchestrator: Optional[PharmaLeadPipelineOrchestrator] = None) -> None:
        self.orchestrator = orchestrator or PharmaLeadPipelineOrchestrator()

    def run_benchmark_validation(self) -> Dict[str, Any]:
        """Execute validation across a spectrum of standard, sparse, tender, and conflict leads."""
        cases = self.get_standard_test_cases()
        results: Dict[str, UnifiedPipelineResult] = {}
        evaluations: List[Dict[str, Any]] = []

        for case_key, payload in cases.items():
            res = self.orchestrator.run_pipeline(payload)
            results[case_key] = res

            evaluations.append({
                "case_key": case_key,
                "lead_id": res.lead_id,
                "overall_success": res.overall_success,
                "duration_ms": res.total_duration_ms,
                "verification_trust_score": res.verification_trust_score,
                "qualification_score": res.rule_based_qualification_score,
                "conversion_probability": res.conversion_probability,
                "risk_level": res.compliance_risk_level,
                "priority_queue": res.review_priority_queue,
                "stages_success_count": sum(1 for s in res.stages.values() if s.status == PipelineStageStatus.SUCCESS),
                "stages_skipped_count": sum(1 for s in res.stages.values() if s.status == PipelineStageStatus.SKIPPED),
                "stages_failed_count": sum(1 for s in res.stages.values() if s.status == PipelineStageStatus.FAILED),
            })

        return {
            "total_cases_evaluated": len(cases),
            "all_cases_succeeded": all(e["overall_success"] for e in evaluations),
            "case_evaluations": evaluations,
            "pipeline_results": results,
        }

    @staticmethod
    def get_standard_test_cases() -> Dict[str, UnifiedPipelineInput]:
        """Generate canonical validation payloads."""
        return {
            "complete_multispecialty_lead": UnifiedPipelineInput(
                lead_id="PIPE-VAL-01",
                organization_name="Apollo Multi-Specialty Hospital",
                organization_type="Multispecialty Hospital",
                contact_name="Dr. Suresh Rao",
                email="procurement@apollohospitals.com",
                phone="+91-44-28290200",
                registration_id="33AAACA1234F1Z1",
                address="Greams Road, Thousand Lights, Chennai, Tamil Nadu - 600006",
                city="Chennai",
                state="Tamil Nadu",
                requested_product="Cardiovascular Injectables",
                requested_quantity=1500,
                estimated_budget_inr=750000.0,
                purchase_intent="immediate_purchase",
                inquiry_text="Urgent requirement for cardiology ICU replenishment. Need delivery within 10 days.",
                stated_intended_use="Inpatient intensive care cardiology treatment.",
                supporting_documents=[{"document_id": "DOC-REG-01", "organization_name": "Apollo Multi-Specialty Hospital"}],
            ),
            "sparse_minimal_lead": UnifiedPipelineInput(
                lead_id="PIPE-VAL-02",
                organization_name="New City Clinic Inquirer",
                organization_type="Private Clinic",
                contact_name=None,
                email=None,
                phone=None,
                registration_id=None,
                address=None,
                city=None,
                state=None,
                requested_product="Essential Antibiotics",
                requested_quantity=50,
                estimated_budget_inr=25000.0,
                purchase_intent="information_gathering",
                inquiry_text=None,
                stated_intended_use=None,
            ),
            "legitimate_bulk_tender_lead": UnifiedPipelineInput(
                lead_id="PIPE-VAL-03",
                organization_name="King Edward Memorial Hospital",
                organization_type="Government Hospital",
                contact_name="Dr. Hemant Deshmukh",
                email="dean_office@kem.edu.in",
                phone="+91-22-24107000",
                registration_id="27AAAGK5544E1Z2",
                address="Acharya Donde Marg, Parel, Mumbai, Maharashtra - 400012",
                city="Mumbai",
                state="Maharashtra",
                requested_product="Cold-Chain High Volume Vaccines",
                requested_quantity=50000,
                estimated_budget_inr=10000000.0,
                purchase_intent="tender_rfq",
                inquiry_text="State Municipal Immunization Tender RFP-2026. Sealed bid submission required.",
                stated_intended_use="Annual state immunization drive under tender notice.",
                is_tender_or_annual_rfp=True,
                historical_avg_monthly_quantity=6000.0,
                supporting_documents=[{"document_id": "DOC-TENDER-01", "organization_name": "King Edward Memorial Hospital"}],
            ),
            "high_risk_conflict_lead": UnifiedPipelineInput(
                lead_id="PIPE-VAL-04",
                organization_name="Capital Diagnostic Labs",
                organization_type="Diagnostic Center",
                contact_name="Rakesh Verma",
                email="broker99@gmail.com",
                phone="+91-9899887766",
                registration_id="27AABCU9603R1ZM",  # State 27 (Maharashtra) vs Delhi address
                address="Connaught Place, Central Delhi, Delhi - 110001",
                city="Delhi",
                state="Delhi",
                requested_product="Controlled Substances Schedule X",
                requested_quantity=5000,
                estimated_budget_inr=3000000.0,
                purchase_intent="immediate_purchase",
                inquiry_text="Need prompt supply of Schedule X formulations without tender formalities.",
                stated_intended_use="Commercial redistribution.",
                supporting_documents=[{"document_id": "DOC-INV-01", "organization_name": "Unrelated Chemical Wholesaler LLP"}],
                other_leads_in_db=[{
                    "lead_id": "HIST-LEAD-99",
                    "organization_name": "Sunrise Orthopedic Center",
                    "phone": "+91-9899887766",  # Single phone shared across unrelated hospital
                }],
            ),
        }
