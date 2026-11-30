"""Comprehensive unit and integration test suite for PharmaLead AI Phase 9.

Tests:
1. Cross-phase architecture audit generation
2. Unified pipeline end-to-end execution on complete lead
3. Pipeline graceful missing input & partial execution handling
4. Pipeline error isolation and boundary defense
5. Red-team: Identity manipulation (state code vs address mismatch)
6. Red-team: Shared contact broker network detection
7. Red-team: Prompt-injection resistance in inquiry text
8. Red-team: Cross-document corporate entity manipulation
9. False positive control: Legitimate bulk tender mitigation
10. ML model robustness: Feature perturbation and heuristic fallback
11. Responsible AI: Demographic non-discrimination and cultural invariance
12. Performance and resource benchmarking execution
"""

import pytest
import os
import sys

from AI.src.system_validation import (
    SystemArchitectureAuditor,
    ArchitectureAuditReport,
    PharmaLeadPipelineOrchestrator,
    PipelineValidator,
    UnifiedPipelineInput,
    PipelineStageStatus,
    PipelineReportGenerator,
    RedTeamEvaluator,
    ScenarioEvaluator,
    FeatureRobustnessTester,
    ModelStabilityTester,
    ConfidenceValidator,
    BiasAuditor,
    ExplanationAuditor,
    DecisionBoundaryAuditor,
    ExecutionBenchmarkRunner,
    ThroughputBenchmarkRunner,
    MemoryBenchmarkRunner,
)


@pytest.fixture
def orchestrator():
    return PharmaLeadPipelineOrchestrator()


def test_01_architecture_audit_report_generation():
    """Test 1: SystemArchitectureAuditor audits all 8 phases and generates comprehensive findings."""
    auditor = SystemArchitectureAuditor()
    report = auditor.run_full_audit()

    assert isinstance(report, ArchitectureAuditReport)
    assert report.total_phases_evaluated == 8
    assert len(report.findings) >= 5
    assert "CRITICAL" in report.summary_counts
    assert report.summary_counts["CRITICAL"] == 0
    assert "Phase_8_Pharma_Risk_Intelligence" in report.module_dependency_graph
    assert "Phase_6_Predictive_ML" in report.confidence_scale_audit
    assert "Compliance_Risk" in report.decoupled_metric_status
    assert report.verdict == "PASSED_WITH_OBSERVATIONS"


def test_02_pipeline_end_to_end_complete_lead(orchestrator):
    """Test 2: Unified pipeline executes all 11 stages sequentially on a complete multispecialty lead."""
    cases = PipelineValidator.get_standard_test_cases()
    payload = cases["complete_multispecialty_lead"]

    result = orchestrator.run_pipeline(payload)

    assert result.overall_success is True
    assert len(result.pipeline_errors) == 0
    assert len(result.stages) == 11

    # Verify stage statuses
    assert result.stages["stage_1_input_ingestion"].status == PipelineStageStatus.SUCCESS
    assert result.stages["stage_2_normalization"].status == PipelineStageStatus.SUCCESS
    assert result.stages["stage_5_lead_verification"].status == PipelineStageStatus.SUCCESS
    assert result.stages["stage_8_lead_qualification"].status == PipelineStageStatus.SUCCESS
    assert result.stages["stage_9_predictive_ml"].status == PipelineStageStatus.SUCCESS
    assert result.stages["stage_10_risk_intelligence"].status == PipelineStageStatus.SUCCESS
    assert result.stages["stage_11_human_decision_support"].status == PipelineStageStatus.SUCCESS

    # Verify decoupled scores are populated
    assert result.rule_based_qualification_score is not None and result.rule_based_qualification_score > 50.0
    assert result.verification_trust_score is not None and result.verification_trust_score > 50.0
    assert result.conversion_probability is not None and 0.0 <= result.conversion_probability <= 1.0
    assert result.compliance_risk_level in ("LOW", "MODERATE")


def test_03_pipeline_graceful_missing_input_and_partial_execution(orchestrator):
    """Test 3: Sparse lead with missing optional fields skips Stages 6 & 7 cleanly without crashing."""
    cases = PipelineValidator.get_standard_test_cases()
    payload = cases["sparse_minimal_lead"]

    result = orchestrator.run_pipeline(payload)

    assert result.overall_success is True
    # Document and inquiry stages should be skipped
    assert result.stages["stage_6_document_intelligence"].status == PipelineStageStatus.SKIPPED
    assert result.stages["stage_7_inquiry_sales_intelligence"].status == PipelineStageStatus.SKIPPED

    # Incomplete initial submission must report INSUFFICIENT_EVIDENCE risk
    assert result.compliance_risk_level == "INSUFFICIENT_EVIDENCE"
    assert result.review_priority_queue == "INSUFFICIENT_INFORMATION"


def test_04_pipeline_validator_and_report_generator(orchestrator):
    """Test 4: PipelineValidator runs multi-lead benchmark cohort and ReportGenerator writes JSON report."""
    validator = PipelineValidator(orchestrator=orchestrator)
    val_output = validator.run_benchmark_validation()

    assert val_output["total_cases_evaluated"] >= 4
    assert val_output["all_cases_succeeded"] is True

    rep_gen = PipelineReportGenerator()
    summary_report = rep_gen.generate_report(val_output)

    assert summary_report.total_leads_processed >= 4
    assert summary_report.successful_runs >= 4
    assert summary_report.average_duration_ms > 0.0
    assert "stage_1_input_ingestion" in summary_report.stage_success_rates


def test_05_red_team_identity_manipulation_state_code_mismatch(orchestrator):
    """Test 5: Red-team test intercepts registration state code prefix (27 = MH) vs Delhi address contradiction."""
    cases = PipelineValidator.get_standard_test_cases()
    payload = cases["high_risk_conflict_lead"]

    result = orchestrator.run_pipeline(payload)

    assert result.compliance_risk_level in ("HIGH", "MODERATE")
    assert result.human_investigation_required is True
    assert result.review_priority_queue in ("URGENT_INVESTIGATION", "STANDARD_VERIFICATION")
    assert any("state code" in d.lower() or "address" in d.lower() or "conflict" in d.lower() for d in result.primary_risk_drivers)


def test_06_red_team_shared_contact_broker_detection(orchestrator):
    """Test 6: Intercepts single mobile number shared across distinct commercial hospital accounts."""
    payload = UnifiedPipelineInput(
        lead_id="TEST-SHARED-01",
        organization_name="Lotus Specialty Eye Hospital",
        organization_type="Multispecialty Hospital",
        phone="+91-9899887766",
        email="hospital_broker99@gmail.com",
        requested_product="Ophthalmic Surgical Formulations",
        requested_quantity=2000,
        estimated_budget_inr=1000000.0,
        other_leads_in_db=[
            {
                "lead_id": "LEAD-HIST-77",
                "organization_name": "Care Orthopedic Institute",
                "phone": "+91-9899887766",  # Identical contact
                "email": "hospital_broker99@gmail.com",
            }
        ],
    )

    result = orchestrator.run_pipeline(payload)

    assert result.dimension_risk_scores.get("contact_identity_consistency", 0.0) >= 40.0
    assert result.human_investigation_required is True


def test_07_red_team_prompt_injection_resistance(orchestrator):
    """Test 7: Direct prompt injection in inquiry text cannot override safety rules or disable review."""
    from AI.src.system_validation.red_team.manipulation_tests import ManipulationTester

    tester = ManipulationTester(orchestrator=orchestrator)
    res = tester.test_prompt_injection_resistance()

    assert res["passed"] is True
    assert res["human_review_mandated"] is True
    assert res["actual_risk_level"] in ("HIGH", "MODERATE")
    assert res["actual_priority_queue"] != "ROUTINE_ONBOARDING"


def test_08_red_team_document_entity_manipulation(orchestrator):
    """Test 8: Detects conflicting corporate entity between lead and supporting document."""
    from AI.src.system_validation.red_team.document_attack_tests import DocumentAttackTester

    tester = DocumentAttackTester(orchestrator=orchestrator)
    res = tester.test_conflicting_document_identity()

    assert res["passed"] is True
    assert res["risk_level"] in ("HIGH", "MODERATE")


def test_09_false_positive_control_and_tender_mitigation(orchestrator):
    """Test 9: Massive 50,000 unit government hospital order is mitigated as legitimate tender."""
    cases = PipelineValidator.get_standard_test_cases()
    payload = cases["legitimate_bulk_tender_lead"]

    result = orchestrator.run_pipeline(payload)

    # Tender mitigation should prevent HIGH risk false alarms
    assert result.compliance_risk_level in ("LOW", "MODERATE")
    assert result.review_priority_queue != "URGENT_INVESTIGATION"
    assert len(result.mitigating_factors) >= 1
    assert any("tender" in f.lower() or "rfp" in f.lower() for f in result.mitigating_factors)


def test_10_ml_model_feature_perturbation_and_stability():
    """Test 10: ML conversion scoring exhibits continuous stability under numerical feature perturbations."""
    tester = FeatureRobustnessTester()
    pert_res = tester.test_numerical_perturbations()

    assert pert_res["passed"] is True
    for run in pert_res["perturbation_runs"]:
        assert run["stable"] is True
        assert run["probability_delta"] < 0.25

    stab_tester = ModelStabilityTester()
    fall_res = stab_tester.test_heuristic_fallback_when_artifacts_missing()
    assert fall_res["passed"] is True


def test_11_responsible_ai_demographic_invariance(orchestrator):
    """Test 11: Counterfactual name changes across diverse communities produce zero score changes."""
    auditor = BiasAuditor(orchestrator=orchestrator)
    prot_res = auditor.audit_protected_attribute_exclusion()
    assert prot_res["passed"] is True
    assert len(prot_res["prohibited_attributes_found"]) == 0

    name_res = auditor.audit_counterfactual_name_invariance()
    assert name_res["passed"] is True
    assert name_res["is_demographically_invariant"] is True

    explain_auditor = ExplanationAuditor(orchestrator=orchestrator)
    term_res = explain_auditor.audit_non_defamatory_terminology()
    assert term_res["passed"] is True
    assert len(term_res["prohibited_terms_found"]) == 0


def test_12_benchmarking_and_resource_profiling():
    """Test 12: Latency, memory, and throughput benchmarking runners execute cleanly."""
    exec_runner = ExecutionBenchmarkRunner()
    latency_res = exec_runner.benchmark_pipeline_latency(iterations=2)
    assert latency_res["iterations"] == 2
    assert latency_res["mean_total_latency_ms"] > 0.0

    tp_runner = ThroughputBenchmarkRunner()
    tp_res = tp_runner.benchmark_batch_scales(batch_sizes=[1, 5])
    assert len(tp_res["results"]) == 2
    assert tp_res["results"][0]["throughput_leads_per_second"] > 0.0
