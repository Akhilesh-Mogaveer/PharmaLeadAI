"""Unit and integration tests for Phase 2: Explainable Lead Qualification Engine.

Verifies:
1. High-intent hospital leads.
2. Low-intent inquiries.
3. Diagnostic laboratory leads.
4. Missing information neutrality (no negative penalty bias).
5. Conflicting data detection and action generation.
6. Geographic fit sensitivity across tiers.
7. Separation of commercial priority from data confidence and verification status.
8. Configurable weights and priority threshold validation.
9. Explainable factor breakdowns and weighted contribution arithmetic.
10. Batch processing on synthetic datasets.
"""

import json
from pathlib import Path
import pytest

from AI.src.lead_intelligence.schemas import (
    FieldMetadata,
    LeadRecord,
    NormalizedContact,
    NormalizedOrganization,
    ProvenanceType,
    ValidatedEmail,
    ValidatedPhone,
    VerificationStatus,
)
from AI.src.lead_qualification.schemas import (
    FactorScore,
    LeadQualificationResult,
    PriorityCategory,
    PriorityThresholdsConfig,
    QualificationContext,
    ScoringWeightsConfig,
)
from AI.src.lead_qualification.service import LeadQualificationService
from AI.src.lead_qualification.scoring_engine import (
    evaluate_lead_qualification,
    score_organization_relevance,
    score_product_relevance,
    score_purchase_intent,
    score_engagement,
    score_business_potential,
    score_geographic_fit,
)


@pytest.fixture
def qualification_service() -> LeadQualificationService:
    return LeadQualificationService()


@pytest.fixture
def base_hospital_lead() -> LeadRecord:
    return LeadRecord(
        lead_id="LEAD-TEST-001",
        organization=NormalizedOrganization(
            raw_name="Apollo Multispecialty Hospitals Ltd",
            normalized_name="Apollo Multispecialty Hospital",
            canonical_name="Apollo Hospital",
            organization_type="Multispecialty Hospital",
            branch_name="Bannerghatta Road",
            city="Bengaluru",
            state="Karnataka",
            metadata=FieldMetadata(
                confidence=0.98,
                provenance=ProvenanceType.DOCUMENT_EXTRACTION,
                verification_status=VerificationStatus.VERIFIED,
            ),
        ),
        contact=NormalizedContact(
            raw_name="Dr. Sunita Sharma",
            salutation="Dr.",
            first_name="Sunita",
            last_name="Sharma",
            full_name="Dr. Sunita Sharma",
            designation="Director of Clinical Oncology",
            department="Oncology",
            metadata=FieldMetadata(
                confidence=0.95,
                provenance=ProvenanceType.DOCUMENT_EXTRACTION,
                verification_status=VerificationStatus.VERIFIED,
            ),
        ),
        email=ValidatedEmail(
            raw_email="sunita.sharma@apollohospitals.com",
            normalized_email="sunita.sharma@apollohospitals.com",
            is_valid=True,
            domain="apollohospitals.com",
            is_free_provider=False,
            metadata=FieldMetadata(
                confidence=0.99,
                provenance=ProvenanceType.DOCUMENT_EXTRACTION,
                verification_status=VerificationStatus.VERIFIED,
            ),
        ),
        phone=ValidatedPhone(
            raw_phone="+91 98450 99887",
            e164_format="+919845099887",
            is_valid=True,
            country_code="IN",
            phone_type="mobile",
            metadata=FieldMetadata(
                confidence=0.97,
                provenance=ProvenanceType.DOCUMENT_EXTRACTION,
                verification_status=VerificationStatus.VERIFIED,
            ),
        ),
        territory="South-KA-BLR",
        product_interest=["OncoShield-500", "Immunotex-mAb"],
        estimated_budget=3500000.0,
        notes="Active hospital formulary evaluation for annual rate contract.",
        tags=["Tier-1 Hospital", "Oncology Key Account"],
    )


def test_high_intent_hospital_lead(qualification_service, base_hospital_lead):
    """Test 1: High-intent multispecialty hospital lead scores High Priority with complete explainability."""
    context = QualificationContext(
        purchase_intent="Immediate Tender / Evaluation",
        engagement_type="Medical Congress In-Person Meeting (APICON India)",
        urgency="Immediate (< 30 days)",
        decision_maker_identified=True,
        tender_notice_reference="TDR-APOLLO-2026-089",
    )

    result = qualification_service.qualify_lead(base_hospital_lead, context)

    assert result.lead_id == "LEAD-TEST-001"
    assert result.overall_score >= 85.0
    assert result.priority_category == PriorityCategory.HIGH

    # Verify all 6 factors are present and have high scores
    assert len(result.factors) == 6
    for factor_name, factor in result.factors.items():
        assert factor.raw_score >= 80.0
        assert factor.weighted_contribution > 0.0
        assert len(factor.positive_reasons) > 0

    # Verify explainability aggregations
    assert len(result.all_positive_reasons) >= 5
    assert any("tender" in r.lower() or "formulary" in r.lower() for r in result.all_positive_reasons)
    assert any("high commercial" in a.lower() for a in result.recommended_actions)


def test_low_intent_inquiry(qualification_service):
    """Test 2: Low-intent cold inquiry scores Low Priority with clear missing evidence and nurturing action."""
    low_lead = LeadRecord(
        lead_id="LEAD-TEST-002",
        organization=NormalizedOrganization(
            raw_name="City Corner Chemist & Druggist",
            normalized_name="City Corner Chemist",
            canonical_name="City Corner Chemist",
            organization_type="Retail Pharmacy",
            city="Barabanki",
            state="Uttar Pradesh",
        ),
        contact=NormalizedContact(
            raw_name="Mr. Amit Verma",
            first_name="Amit",
            last_name="Verma",
            full_name="Amit Verma",
            designation="Shop Manager",
        ),
        email=ValidatedEmail(raw_email="amit.chemist@gmail.com", is_valid=True, is_free_provider=True),
        phone=ValidatedPhone(raw_phone="+919876543210", is_valid=True),
        product_interest=[],
        estimated_budget=50000.0,
        notes="General inquiry asking for free sample brochures.",
        tags=["Cold List Ingestion"],
    )
    context = QualificationContext(
        purchase_intent="General Inquiry / Academic Literature",
        engagement_type="Cold Import",
    )

    result = qualification_service.qualify_lead(low_lead, context)

    assert result.overall_score < 50.0
    assert result.priority_category == PriorityCategory.LOW
    assert len(result.all_negative_or_missing_evidence) > 0
    assert any("nurturing" in a.lower() or "low priority" in a.lower() for a in result.recommended_actions)


def test_diagnostic_laboratory_lead(qualification_service):
    """Test 3: Diagnostic laboratory inquiry scores appropriately for diagnostic segment."""
    diag_lead = LeadRecord(
        lead_id="LEAD-TEST-003",
        organization=NormalizedOrganization(
            raw_name="Metropolis Diagnostic & Pathology Center Pvt Ltd",
            normalized_name="Metropolis Diagnostic Center",
            canonical_name="Metropolis Diagnostic",
            organization_type="Diagnostic Laboratory",
            city="Mumbai",
            state="Maharashtra",
        ),
        contact=NormalizedContact(
            raw_name="Dr. Prakash Mehta",
            salutation="Dr.",
            first_name="Prakash",
            last_name="Mehta",
            full_name="Dr. Prakash Mehta",
            designation="Head of Molecular Diagnostics",
        ),
        email=ValidatedEmail(raw_email="prakash.m@metropolis.in", is_valid=True, domain="metropolis.in"),
        phone=ValidatedPhone(raw_phone="+919820011223", is_valid=True),
        product_interest=["Biomarker Screening Kits", "Immuno-Assay Reagents"],
        estimated_budget=1200000.0,
    )
    context = QualificationContext(
        purchase_intent="Quarterly Budgetary Review",
        engagement_type="Webinar on Molecular Pathology",
    )

    result = qualification_service.qualify_lead(diag_lead, context)

    assert result.priority_category in [PriorityCategory.HIGH, PriorityCategory.MEDIUM]
    org_factor = result.factors["organization_relevance"]
    assert any("diagnostic" in r.lower() for r in org_factor.positive_reasons)


def test_missing_information_neutrality(qualification_service):
    """Test 4: Missing data must NOT be penalized with 0 scores; neutral baselines applied without negative bias."""
    sparse_lead = LeadRecord(
        lead_id="LEAD-TEST-004",
        organization=NormalizedOrganization(
            raw_name="Unknown Organization",
            normalized_name="Unknown Organization",
            canonical_name="Unknown Organization",
            organization_type="Unknown",
        ),
        contact=NormalizedContact(
            raw_name="",
            first_name="",
            last_name="",
            full_name="",
        ),
        email=ValidatedEmail(raw_email=""),
        phone=ValidatedPhone(raw_phone=""),
        product_interest=[],
        estimated_budget=None,
    )

    result = qualification_service.qualify_lead(sparse_lead, context=None)

    # Missing factors receive 50.0 neutral baseline rather than 0
    for factor_name, factor in result.factors.items():
        assert factor.raw_score == 50.0
        assert factor.status == "Unknown / Insufficient Evidence"
        assert len(factor.negative_or_missing_evidence) > 0

    # Overall score should be exactly 50.0 (neutral)
    assert abs(result.overall_score - 50.0) < 0.1
    assert result.priority_category == PriorityCategory.MEDIUM

    # Practical recommendations generated to acquire missing info
    assert any("obtain missing institutional information" in a.lower() for a in result.recommended_actions)
    assert any("confirm product requirements" in a.lower() for a in result.recommended_actions)
    assert any("procurement department" in a.lower() for a in result.recommended_actions)


def test_conflicting_data_handling(qualification_service, base_hospital_lead):
    """Test 5: Conflicting data triggers targeted review actions without fabricating scores."""
    context = QualificationContext(
        conflicting_data_notes="Stated hospital branch in Whitefield conflicts with physician registration in Jayanagar campus.",
        purchase_intent="Immediate Evaluation",
    )

    result = qualification_service.qualify_lead(base_hospital_lead, context)

    # Action list must explicitly flag conflicting data review
    assert any("review conflicting information" in a.lower() for a in result.recommended_actions)
    assert "Whitefield" in result.recommended_actions[0] or "Jayanagar" in result.recommended_actions[0]


def test_geographical_relevance_sensitivity(qualification_service):
    """Test 6: Geographic fit scores operational pharma clusters higher than unserved regions."""
    # Metro lead
    metro_lead = LeadRecord(
        lead_id="LEAD-METRO",
        organization=NormalizedOrganization(
            raw_name="City Hospital",
            normalized_name="City Hospital",
            canonical_name="City Hospital",
            city="Bengaluru",
        ),
        contact=NormalizedContact(raw_name="Dr. Rao", first_name="Ramesh", last_name="Rao", full_name="Dr. Ramesh Rao"),
        email=ValidatedEmail(raw_email="r@city.org", is_valid=True),
        phone=ValidatedPhone(raw_phone="+919845011111", is_valid=True),
    )

    # Remote lead
    remote_lead = LeadRecord(
        lead_id="LEAD-REMOTE",
        organization=NormalizedOrganization(
            raw_name="Remote Clinic",
            normalized_name="Remote Clinic",
            canonical_name="Remote Clinic",
            city="Unserved Out-of-Territory Hill Station",
        ),
        contact=NormalizedContact(raw_name="Dr. Rao", first_name="Ramesh", last_name="Rao", full_name="Dr. Ramesh Rao"),
        email=ValidatedEmail(raw_email="r@remote.org", is_valid=True),
        phone=ValidatedPhone(raw_phone="+919845022222", is_valid=True),
    )

    score_metro = score_geographic_fit(metro_lead, weight=10.0)
    score_remote = score_geographic_fit(remote_lead, weight=10.0)

    assert score_metro.raw_score == 95.0
    assert score_remote.raw_score <= 65.0
    assert score_metro.weighted_contribution > score_remote.weighted_contribution


def test_identical_commercial_potential_different_data_confidence(qualification_service):
    """Test 7: Strictly separates commercial priority score from data completeness and verification status."""
    # Lead A: High potential, high data confidence, verified
    lead_a = LeadRecord(
        lead_id="LEAD-HIGH-CONF",
        organization=NormalizedOrganization(
            raw_name="Tata Memorial Hospital",
            normalized_name="Tata Memorial Hospital",
            canonical_name="Tata Memorial Hospital",
            organization_type="Multispecialty Hospital",
            city="Mumbai",
            metadata=FieldMetadata(confidence=0.99, verification_status=VerificationStatus.VERIFIED),
        ),
        contact=NormalizedContact(
            raw_name="Dr. Anil Kapoor",
            first_name="Anil",
            last_name="Kapoor",
            full_name="Dr. Anil Kapoor",
            designation="Chief Oncologist",
            metadata=FieldMetadata(confidence=0.98, verification_status=VerificationStatus.VERIFIED),
        ),
        email=ValidatedEmail(raw_email="anil.k@tmc.gov.in", is_valid=True, metadata=FieldMetadata(confidence=0.99)),
        phone=ValidatedPhone(raw_phone="+919820099887", is_valid=True, metadata=FieldMetadata(confidence=0.98)),
        product_interest=["OncoShield-500"],
        estimated_budget=6000000.0,
    )

    # Lead B: Identical high commercial potential, but noisy OCR fallback contact and missing email
    lead_b = LeadRecord(
        lead_id="LEAD-LOW-CONF",
        organization=NormalizedOrganization(
            raw_name="Tata Memorial Hospital",
            normalized_name="Tata Memorial Hospital",
            canonical_name="Tata Memorial Hospital",
            organization_type="Multispecialty Hospital",
            city="Mumbai",
            metadata=FieldMetadata(confidence=0.70, provenance=ProvenanceType.OCR_FALLBACK),
        ),
        contact=NormalizedContact(
            raw_name="Dr. A. Kap...",
            first_name="A.",
            last_name="Kap...",
            full_name="Dr. A. Kap...",
            metadata=FieldMetadata(confidence=0.45, provenance=ProvenanceType.OCR_FALLBACK),
        ),
        email=ValidatedEmail(raw_email="", is_valid=False),
        phone=ValidatedPhone(raw_phone="", is_valid=False),
        product_interest=["OncoShield-500"],
        estimated_budget=6000000.0,
    )

    context = QualificationContext(purchase_intent="Immediate Tender / Evaluation")

    res_a = qualification_service.qualify_lead(lead_a, context)
    res_b = qualification_service.qualify_lead(lead_b, context)

    # Both recognize the strong commercial opportunity (Priority is High)
    assert res_a.priority_category == PriorityCategory.HIGH
    assert res_b.priority_category == PriorityCategory.HIGH
    assert abs(res_a.overall_score - res_b.overall_score) < 5.0

    # BUT data confidence and human verification requirement are strictly separated
    assert res_a.data_confidence_score > 0.85
    assert res_a.requires_human_verification is False

    assert res_b.data_confidence_score <= 0.60
    assert res_b.requires_human_verification is True
    assert "email" in res_b.missing_critical_fields
    assert any("verification" in a.lower() for a in res_b.recommended_actions)


def test_configurable_weights_and_thresholds(base_hospital_lead):
    """Test 8: Validates custom weight models, priority cut-offs, and sum-to-100 enforcement."""
    # Valid custom weights: heavy purchase intent (40%) and product (30%)
    custom_weights = ScoringWeightsConfig(
        organization_relevance=10.0,
        product_relevance=30.0,
        purchase_intent=40.0,
        engagement=10.0,
        business_potential=5.0,
        geographic_fit=5.0,
    )
    # Valid custom thresholds
    custom_thresholds = PriorityThresholdsConfig(high_threshold=85.0, medium_threshold=60.0)

    svc = LeadQualificationService(default_weights=custom_weights, default_thresholds=custom_thresholds)
    context = QualificationContext(purchase_intent="Immediate Tender")
    res = svc.qualify_lead(base_hospital_lead, context)

    assert res.factors["purchase_intent"].weight == 40.0
    assert res.factors["product_relevance"].weight == 30.0

    # Invalid weights rejecting non-100 sum
    with pytest.raises(ValueError, match="Scoring weights must sum to 100.0"):
        ScoringWeightsConfig(
            organization_relevance=20.0,
            product_relevance=20.0,
            purchase_intent=20.0,
            engagement=20.0,
            business_potential=20.0,
            geographic_fit=20.0,  # Sum = 120
        )

    # Invalid thresholds rejecting high <= medium
    with pytest.raises(ValueError, match="must be strictly greater than"):
        PriorityThresholdsConfig(high_threshold=50.0, medium_threshold=60.0)


def test_explainable_score_breakdown_arithmetic(qualification_service, base_hospital_lead):
    """Test 9: The sum of weighted contributions matches the overall score with mathematical precision."""
    res = qualification_service.qualify_lead(base_hospital_lead)

    sum_contributions = sum(f.weighted_contribution for f in res.factors.values())
    assert abs(sum_contributions - res.overall_score) < 0.2

    # Verify no factor produces empty explanations
    for factor in res.factors.values():
        reasons_count = len(factor.positive_reasons) + len(factor.negative_or_missing_evidence)
        assert reasons_count > 0, f"Factor {factor.factor_name} has no explainability rationale"


def test_batch_qualification_on_synthetic_data(qualification_service):
    """Test 10: Batch qualification on existing synthetic dataset from Phase 1."""
    synthetic_path = Path("AI/data/synthetic/leads.json")
    if not synthetic_path.exists():
        pytest.skip("Synthetic leads file not found.")

    with open(synthetic_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    leads = [LeadRecord(**item) for item in data]
    results = qualification_service.batch_qualify(leads)

    assert len(results) == len(leads)
    for res in results:
        assert 0.0 <= res.overall_score <= 100.0
        assert res.priority_category in [PriorityCategory.HIGH, PriorityCategory.MEDIUM, PriorityCategory.LOW]
        assert len(res.factors) == 6
        assert len(res.recommended_actions) > 0
