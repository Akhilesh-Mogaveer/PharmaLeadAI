"""Comprehensive unit tests for Phase 8 Pharmaceutical Fraud, Suspicious Procurement & Misuse-Risk Intelligence.

Validates organization consistency, procurement anomalies, legitimate bulk mitigation,
intent signal extraction, cross-document conflicts, Responsible AI safeguards, and human review checklists.
"""

import pytest
import numpy as np
import pandas as pd

from AI.src.pharma_risk_intelligence.organization import (
    EvidenceStatus,
    RiskLevel,
    OrganizationSignalExtractor,
    OrganizationConsistencyChecker,
    OrganizationRiskAnalyzer,
)
from AI.src.pharma_risk_intelligence.procurement import (
    ProcurementRecord,
    ProcurementAnomalyDetector,
    QuantityAnalyzer,
)
from AI.src.pharma_risk_intelligence.misuse import (
    MisuseRiskAnalyzer,
    IntentSignalExtractor,
    RequirementConsistencyAnalyzer,
)
from AI.src.pharma_risk_intelligence.cross_validation import (
    DocumentConsistencyChecker,
    LeadRelationshipAnalyzer,
    EntityRelationshipDetector,
    EntityRelationshipType,
    InconsistencyReportBuilder,
)
from AI.src.pharma_risk_intelligence.assessment import (
    ReviewPriority,
    PharmaRiskAssessmentService,
    RiskScoreEngine,
)
from AI.src.pharma_risk_intelligence.review import (
    ReviewOutcome,
    ReviewCase,
    InvestigationChecklistBuilder,
    EvidenceSummaryCompiler,
    ReviewOutcomeAnalyzer,
)
from AI.src.predictive_ml.data.dataset_generator import generate_synthetic_lead_dataset


@pytest.fixture
def baseline_procurement_df():
    return generate_synthetic_lead_dataset(n_samples=200, random_seed=42)


def test_organization_consistency_and_signal_extraction():
    """Test 1: Extractor identifies registration state code mismatches and domain inconsistencies."""
    extractor = OrganizationSignalExtractor()

    # Case A: GSTIN state code (27 = Maharashtra) conflicts with Delhi address
    signals = extractor.extract_signals(
        organization_name="Delhi Diagnostic Care",
        organization_type="Diagnostic Center",
        email="procurement@delhicare.com",
        registration_id="27AABCU9603R1ZM",  # 27 = Maharashtra code
        address="Connaught Place, Central Delhi, Delhi - 110001",
        requested_product="Oral Antibiotics",
        requested_quantity=200,
    )
    reg_signals = [s for s in signals if s.signal_type.value == "registration_id_mismatch"]
    assert len(reg_signals) == 1
    assert reg_signals[0].severity == "HIGH"
    assert reg_signals[0].evidence_status == EvidenceStatus.CONTRADICTORY

    # Case B: Private clinic requesting high-risk radioactive oncology tracer
    clinic_signals = extractor.extract_signals(
        organization_name="City Wellness Clinic",
        organization_type="Private Clinic",
        email="dr.sharma@wellness.in",
        requested_product="Radioactive Tracers",
        requested_quantity=500,
    )
    mismatch_sigs = [s for s in clinic_signals if s.signal_type.value == "type_requirement_mismatch"]
    assert len(mismatch_sigs) == 1
    assert mismatch_sigs[0].severity == "HIGH"


def test_missing_evidence_vs_contradictory_evidence():
    """Test 2: Analyzer strictly distinguishes between missing information and contradictory evidence."""
    analyzer = OrganizationRiskAnalyzer()

    # Case A: Omitted registration details -> Missing Evidence (NOT fraudulent)
    profile_missing = analyzer.analyze_organization(
        lead_id="LEAD-MISS-01",
        organization_name="Grace Community Clinic",
        organization_type="Private Clinic",
        address="Sector 14, Chandigarh",
        phone="+91-9812345678",
        registration_id=None,  # Missing
    )
    assert profile_missing.risk_level in (RiskLevel.LOW, RiskLevel.MODERATE)
    assert profile_missing.missing_evidence_count >= 1
    assert profile_missing.contradiction_count == 0

    # Case B: Conflicting organization names across documents -> Contradictory Evidence
    supporting_docs = [
        {"document_id": "DOC-REG-01", "organization_name": "Sunrise Commercial Trading Pvt Ltd"}
    ]
    profile_contra = analyzer.analyze_organization(
        lead_id="LEAD-CONTRA-01",
        organization_name="Apex Super Specialty Hospital",
        organization_type="Multispecialty Hospital",
        registration_id="27AABCU9603R1ZM",
        address="Andheri West, Mumbai, Maharashtra",
        supporting_documents=supporting_docs,
    )
    assert profile_contra.contradiction_count >= 1
    assert any("differs materially" in s.description for s in profile_contra.risk_signals)


def test_procurement_anomaly_detection_with_isolation_forest(baseline_procurement_df):
    """Test 3: Procurement anomaly detector trains Isolation Forest and flags statistical volume outliers."""
    detector = ProcurementAnomalyDetector(random_state=42)
    detector.fit_baseline(baseline_procurement_df)

    # Standard order for hospital
    normal_record = ProcurementRecord(
        lead_id="LEAD-NORM-01",
        organization_name="Tata Memorial Hospital",
        organization_type="Cancer Institute",
        product_category="Oncology Formulations",
        requested_quantity=800,
        estimated_budget_inr=1200000.0,
        historical_avg_monthly_quantity=750.0,
    )
    report_norm = detector.analyze_procurement(normal_record)
    assert report_norm.anomaly_tier == "NORMAL"
    assert report_norm.overall_procurement_anomaly_score < 40.0

    # Severe unmitigated surge for small clinic
    outlier_record = ProcurementRecord(
        lead_id="LEAD-OUT-01",
        organization_name="Dr. Rao Homeo Clinic",
        organization_type="Private Clinic",
        product_category="Bulk Cytotoxic Injections",
        requested_quantity=30000,  # Extreme volume for clinic
        estimated_budget_inr=15000000.0,
        historical_avg_monthly_quantity=50.0,
    )
    report_outlier = detector.analyze_procurement(outlier_record)
    assert report_outlier.anomaly_tier in ("REVIEW_RECOMMENDED", "HIGH_ANOMALY")
    assert report_outlier.overall_procurement_anomaly_score >= 60.0


def test_legitimate_bulk_procurement_and_tender_mitigation():
    """Test 4: Anomaly detector accounts for tenders and hospital expansion, mitigating false positive alerts."""
    detector = ProcurementAnomalyDetector()

    # Large order flagged without context
    unmitigated_record = ProcurementRecord(
        lead_id="LEAD-UNMIT-01",
        organization_name="Apollo Hospital Hyderabad",
        organization_type="Multispecialty Hospital",
        product_category="Cardiology Therapeutics",
        requested_quantity=25000,
        estimated_budget_inr=8000000.0,
        historical_avg_monthly_quantity=2000.0,
        is_tender_or_annual_rfp=False,
    )
    rep_unmit = detector.analyze_procurement(unmitigated_record)

    # Identical volume with documented tender context
    tender_record = ProcurementRecord(
        lead_id="LEAD-TEND-01",
        organization_name="Apollo Hospital Hyderabad",
        organization_type="Multispecialty Hospital",
        product_category="Cardiology Therapeutics",
        requested_quantity=25000,
        estimated_budget_inr=8000000.0,
        historical_avg_monthly_quantity=2000.0,
        is_tender_or_annual_rfp=True,
    )
    rep_tender = detector.analyze_procurement(tender_record)

    assert rep_tender.has_legitimate_bulk_context is True
    assert rep_tender.overall_procurement_anomaly_score < rep_unmit.overall_procurement_anomaly_score
    assert any(a.is_mitigated_by_legitimate_context for a in rep_tender.anomalies_detected)


def test_intent_signal_extraction_and_facility_alignment():
    """Test 5: Intent extractor flags clinical mismatches using neutral, non-accusatory terminology."""
    extractor = IntentSignalExtractor()

    # Clinic requesting chemotherapy
    signals = extractor.extract_intent_signals(
        organization_type="Private Clinic",
        inquiry_text="Urgent requirement for acute inpatient chemotherapy delivery and palliative oncology beds.",
        product_category="Oncology Formulations",
    )
    assert len(signals) >= 1
    conflict_sig = next(s for s in signals if s.signal_type.value == "stated_use_type_conflict")
    assert conflict_sig.severity == "HIGH"
    assert "Additional verification recommended" in conflict_sig.description


def test_document_inconsistency_detection():
    """Test 6: Cross-document checker detects registration and quantity conflicts between documents."""
    checker = DocumentConsistencyChecker()

    doc_a = {
        "organization_name": "Fortis Hospital Mohali",
        "registration_id": "03AABCF1234F1Z1",
        "city": "Mohali",
        "requested_quantity": 1000,
    }
    doc_b = {
        "organization_name": "Fortis Hospital Mohali",
        "registration_id": "07AABCF9999F1Z9",  # Contradicting registration
        "city": "Mohali",
        "requested_quantity": 5000,          # Material 5x quantity conflict
    }

    inconsistencies = checker.compare_documents("Invoice_101", doc_a, "PO_505", doc_b)
    assert len(inconsistencies) >= 2
    cats = [inc.category.value for inc in inconsistencies]
    assert "registration_conflict" in cats
    assert "requirement_contradiction" in cats


def test_cross_lead_relationship_analysis_and_anti_merger():
    """Test 7: Entity relationship detector identifies branch networks and shared contacts without merging records."""
    detector = EntityRelationshipDetector()

    lead_a = {"lead_id": "L1", "organization_name": "Apollo Hospitals Chennai", "phone": "+91-44-28290200"}
    lead_b = {"lead_id": "L2", "organization_name": "Apollo Hospitals Hyderabad", "phone": "+91-40-23607777"}

    rel = detector.detect_relationship(lead_a, lead_b)
    assert rel.relationship_type == EntityRelationshipType.HOSPITAL_BRANCH_NETWORK
    assert "separate branch records" in rel.action_guidance.lower()


def test_risk_explanation_and_dimension_synthesis():
    """Test 8: Score engine evaluates all 6 distinct dimensions without collapsing them into a black-box number."""
    service = PharmaRiskAssessmentService()

    assessment = service.assess_lead_risk(
        lead_id="LEAD-TEST-ASSESS",
        organization_name="Global Care Clinic",
        organization_type="Private Clinic",
        requested_product="Controlled Substance Injectable",
        requested_quantity=12000,  # Extreme volume for clinic
        estimated_budget_inr=5000000.0,
        stated_intended_use="acute inpatient oncology surgery",
        address="12 Main Street, Mumbai, Maharashtra",
        registration_id="07AAACC1234D1Z2",  # Delhi registration in Mumbai address
    )

    # Verify all 6 dimensions are populated
    assert len(assessment.dimension_scores) == 6
    assert "organization_consistency" in assessment.dimension_scores
    assert "contact_identity_consistency" in assessment.dimension_scores
    assert "procurement_anomaly_level" in assessment.dimension_scores
    assert "requirement_consistency" in assessment.dimension_scores
    assert "document_consistency" in assessment.dimension_scores
    assert "evidence_completeness" in assessment.dimension_scores

    assert assessment.overall_risk_level == RiskLevel.HIGH
    assert assessment.review_priority == ReviewPriority.URGENT_INVESTIGATION
    assert len(assessment.primary_risk_drivers) >= 2
    assert len(assessment.contradictory_evidence) >= 1


def test_insufficient_evidence_handling():
    """Test 9: System explicitly reports INSUFFICIENT_EVIDENCE rather than fabricating risk or fraud certainty."""
    service = PharmaRiskAssessmentService()

    assessment_sparse = service.assess_lead_risk(
        lead_id="LEAD-SPARSE",
        organization_name="New Health Inquirer",
        organization_type="Healthcare Provider",
        requested_product="Essential Antibiotics",
        requested_quantity=100,
        estimated_budget_inr=50000.0,
        address=None,
        registration_id=None,
        phone=None,
    )

    assert assessment_sparse.overall_risk_level == RiskLevel.INSUFFICIENT_EVIDENCE
    assert assessment_sparse.review_priority == ReviewPriority.INSUFFICIENT_INFORMATION
    assert any("Insufficient" in act for act in assessment_sparse.recommended_actions)


def test_human_review_investigation_checklist_generation():
    """Test 10: Investigation checklist builder generates tailored clarification questions and investigator steps."""
    service = PharmaRiskAssessmentService()
    assessment = service.assess_lead_risk(
        lead_id="LEAD-CHECKLIST-01",
        organization_name="Care Hospital",
        organization_type="Multispecialty Hospital",
        requested_product="High-Volume Vaccines",
        requested_quantity=20000,
        estimated_budget_inr=4000000.0,
    )

    checklist_builder = InvestigationChecklistBuilder()
    checklist, questions = checklist_builder.build_checklist_and_questions(assessment)

    assert len(checklist) >= 1
    assert len(questions) >= 1
    assert any("cold-storage" in item or "bed count" in item or "creditworthiness" in item for item in checklist)


def test_protected_attribute_exclusion_and_responsible_ai():
    """Test 11: Responsible AI guardrail confirms no inferences are drawn from protected attributes or geography."""
    misuse_analyzer = MisuseRiskAnalyzer()

    # Valid lead metadata without forbidden demographics
    valid_lead = {"lead_id": "L1", "organization_type": "Hospital", "budget": 500000.0}
    assert misuse_analyzer.audit_protected_attribute_exclusion(valid_lead) is True

    # Attempt to introduce forbidden demographic attributes into decision logic
    tainted_lead = {"lead_id": "L2", "religion": "Minority", "gender": "Female"}
    assert misuse_analyzer.audit_protected_attribute_exclusion(tainted_lead) is False


def test_prevention_of_unsupported_fraud_accusations_and_policy_rejection():
    """Test 12: Enforces human decision authority and rejects unsupported automated policy rejection."""
    outcome_analyzer = ReviewOutcomeAnalyzer()

    sample_case = ReviewCase(
        case_id="CASE-001",
        lead_id="LEAD-001",
        organization_name="Apex Care Center",
        priority=ReviewPriority.URGENT_INVESTIGATION,
    )

    # 1. Automated rejection is strictly prohibited
    assert sample_case.automated_rejection_prohibited is True

    # 2. Rejecting by policy requires citing formal compliance business rules
    with pytest.raises(ValueError, match="Policy rejection prohibited without citing"):
        outcome_analyzer.adjudicate_case(
            case=sample_case,
            outcome=ReviewOutcome.REJECTED_BY_POLICY,
            reviewer_name="Officer_Deshmukh",
            reviewer_notes="High AI risk score.",
            applied_policy_references=[],  # Empty policy list should raise error
        )

    # 3. Successful adjudication with verified policy citation
    adjudicated = outcome_analyzer.adjudicate_case(
        case=sample_case,
        outcome=ReviewOutcome.REJECTED_BY_POLICY,
        reviewer_name="Officer_Deshmukh",
        reviewer_notes="Facility failed physical verification audit.",
        applied_policy_references=["Compliance SOP Section 4.1: Missing State Drug License"],
    )
    assert adjudicated.outcome == ReviewOutcome.REJECTED_BY_POLICY
    assert adjudicated.assigned_reviewer == "Officer_Deshmukh"
