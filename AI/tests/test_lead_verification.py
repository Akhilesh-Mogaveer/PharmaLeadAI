"""Unit and integration tests for Phase 3: Lead Verification Intelligence.

Verifies:
1. Legitimate hospital with complete corroborated evidence.
2. Hospital with missing contact information.
3. Diagnostic laboratory with free email address (neutral, not fraud).
4. Organization with conflicting physical addresses.
5. Duplicate contact across competing organizations (critical cross-affiliation).
6. Hospital branch with distinct campus information (info level).
7. Distributor with missing registration evidence.
8. Independence test: High commercial priority with low verification trust.
9. Independence test: Low commercial priority with high verification trust.
10. Trust score arithmetic and configurable weights.
11. Batch verification with CRM benchmarks.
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
    VerificationStatus as Phase1VerificationStatus,
)
from AI.src.lead_qualification.schemas import (
    PriorityCategory,
    QualificationContext,
)
from AI.src.lead_qualification.service import LeadQualificationService
from AI.src.lead_verification.schemas import (
    ConflictSeverity,
    DataConflict,
    EvidenceNature,
    EvidenceRecord,
    LeadVerificationResult,
    SourceCategory,
    TrustCategory,
    TrustThresholdsConfig,
    TrustWeightsConfig,
    VerificationMethod,
    VerificationStatus,
)
from AI.src.lead_verification.verification_service import LeadVerificationService


@pytest.fixture
def verification_service() -> LeadVerificationService:
    return LeadVerificationService()


@pytest.fixture
def qualification_service() -> LeadQualificationService:
    return LeadQualificationService()


@pytest.fixture
def legitimate_hospital_lead() -> LeadRecord:
    return LeadRecord(
        lead_id="VERIF-TEST-001",
        organization=NormalizedOrganization(
            raw_name="Manipal Hospitals Pvt Ltd",
            normalized_name="Manipal Hospital, Old Airport Road",
            canonical_name="Manipal Hospital",
            organization_type="Multispecialty Hospital",
            branch_name="Old Airport Road",
            city="Bengaluru",
            state="Karnataka",
            metadata=FieldMetadata(
                confidence=0.98,
                provenance=ProvenanceType.DOCUMENT_EXTRACTION,
                verification_status=Phase1VerificationStatus.VERIFIED,
                document_id="DOC-TENDER-2026-001.pdf",
            ),
        ),
        contact=NormalizedContact(
            raw_name="Dr. Sudarshan Ballal",
            salutation="Dr.",
            first_name="Sudarshan",
            last_name="Ballal",
            full_name="Dr. Sudarshan Ballal",
            designation="Chairman & Medical Director",
            department="Nephrology",
            metadata=FieldMetadata(
                confidence=0.96,
                provenance=ProvenanceType.DOCUMENT_EXTRACTION,
                verification_status=Phase1VerificationStatus.VERIFIED,
                document_id="DOC-TENDER-2026-001.pdf",
            ),
        ),
        email=ValidatedEmail(
            raw_email="sudarshan.ballal@manipalhospitals.com",
            normalized_email="sudarshan.ballal@manipalhospitals.com",
            is_valid=True,
            domain="manipalhospitals.com",
            is_free_provider=False,
            metadata=FieldMetadata(
                confidence=0.99,
                provenance=ProvenanceType.DOCUMENT_EXTRACTION,
                verification_status=Phase1VerificationStatus.VERIFIED,
            ),
        ),
        phone=ValidatedPhone(
            raw_phone="+91 80 2502 4444",
            e164_format="+918025024444",
            is_valid=True,
            country_code="IN",
            phone_type="landline",
            metadata=FieldMetadata(
                confidence=0.97,
                provenance=ProvenanceType.DOCUMENT_EXTRACTION,
                verification_status=Phase1VerificationStatus.VERIFIED,
            ),
        ),
        territory="South-KA-BLR",
        product_interest=["Immunotex-mAb", "Critical Care Infusions"],
        estimated_budget=4500000.0,
    )


def test_legitimate_hospital_with_complete_evidence(verification_service, legitimate_hospital_lead):
    """Test 1: Fully corroborated legitimate hospital achieves High Trust, Verified status, and zero conflicts."""
    result = verification_service.verify_lead(legitimate_hospital_lead)

    assert result.lead_id == "VERIF-TEST-001"
    assert result.overall_trust_score >= 85.0
    assert result.trust_category == TrustCategory.HIGH_TRUST
    assert result.overall_verification_status == VerificationStatus.VERIFIED
    assert result.organization_verification.status == VerificationStatus.VERIFIED
    assert result.contact_verification.status == VerificationStatus.VERIFIED
    assert len(result.conflicts) == 0
    assert result.requires_human_review is False
    assert len(result.evidence_chain) >= 4


def test_hospital_with_missing_contact_info(verification_service):
    """Test 2: Hospital with missing contact person results in unverified contact, neutral missing evidence, and request action."""
    sparse_contact_lead = LeadRecord(
        lead_id="VERIF-TEST-002",
        organization=NormalizedOrganization(
            raw_name="Fortis Hospital Bangalore",
            normalized_name="Fortis Hospital",
            canonical_name="Fortis Hospital",
            organization_type="Multispecialty Hospital",
            city="Bengaluru",
            state="Karnataka",
        ),
        contact=NormalizedContact(
            raw_name="",
            first_name="",
            last_name="",
            full_name="",
        ),
        email=ValidatedEmail(raw_email=""),
        phone=ValidatedPhone(raw_phone=""),
    )

    result = verification_service.verify_lead(sparse_contact_lead)

    assert result.contact_verification.status == VerificationStatus.UNVERIFIED
    assert result.trust_category in (TrustCategory.MODERATE_TRUST, TrustCategory.INSUFFICIENT_EVIDENCE)
    assert any("contact" in a.lower() or "capture" in a.lower() for a in result.recommended_actions)


def test_diagnostic_laboratory_free_email(verification_service):
    """Test 3: Diagnostic laboratory using Gmail is recognized as unaligned domain without fraudulent bias."""
    lab_lead = LeadRecord(
        lead_id="VERIF-TEST-003",
        organization=NormalizedOrganization(
            raw_name="Suburban Diagnostics Pathology Lab Pvt Ltd",
            normalized_name="Suburban Diagnostics",
            canonical_name="Suburban Diagnostics",
            organization_type="Diagnostic Laboratory",
            city="Mumbai",
            state="Maharashtra",
        ),
        contact=NormalizedContact(
            raw_name="Dr. Sanjay Arora",
            salutation="Dr.",
            first_name="Sanjay",
            last_name="Arora",
            full_name="Dr. Sanjay Arora",
            designation="Managing Director",
            department="Pathology",
        ),
        email=ValidatedEmail(
            raw_email="sanjay.arora.lab@gmail.com",
            normalized_email="sanjay.arora.lab@gmail.com",
            is_valid=True,
            domain="gmail.com",
            is_free_provider=True,
        ),
        phone=ValidatedPhone(
            raw_phone="+91 98200 12345",
            e164_format="+919820012345",
            is_valid=True,
        ),
    )

    result = verification_service.verify_lead(lab_lead)

    assert result.contact_verification.is_free_email is True
    assert result.contact_verification.email_domain_aligned is False
    domain_dim = result.dimension_scores["domain_alignment"]
    # Free email receives neutral 55.0 rather than hostile 0
    assert domain_dim.raw_score == 55.0
    assert any("free" in a.lower() or "request official" in a.lower() for a in result.recommended_actions)


def test_organization_with_conflicting_addresses(verification_service, legitimate_hospital_lead):
    """Test 4: Organization city differing from CRM record generates a WARNING conflict and location review action."""
    # Existing CRM record states Mumbai, but new lead says Bengaluru
    crm_lead = LeadRecord(
        lead_id="CRM-BENCH-001",
        organization=NormalizedOrganization(
            raw_name="Manipal Hospitals Corporate",
            normalized_name="Manipal Hospital",
            canonical_name="Manipal Hospital",
            city="Mumbai",
        ),
        contact=NormalizedContact(raw_name="Admin", first_name="Admin", last_name="User", full_name="Admin"),
        email=ValidatedEmail(raw_email="info@manipalhospitals.com", is_valid=True),
        phone=ValidatedPhone(raw_phone="+912222001122", is_valid=True),
    )

    result = verification_service.verify_lead(
        lead=legitimate_hospital_lead,
        crm_benchmark_lead=crm_lead,
    )

    loc_conflicts = [c for c in result.conflicts if c.field_name == "city"]
    assert len(loc_conflicts) == 1
    assert loc_conflicts[0].severity == ConflictSeverity.WARNING
    assert "Bengaluru" in str(loc_conflicts[0].observed_values)
    assert "Mumbai" in str(loc_conflicts[0].observed_values)
    assert result.requires_human_review is True
    assert any("conflict in 'city'" in a.lower() for a in result.recommended_actions)


def test_duplicate_contact_across_competing_organizations(verification_service, legitimate_hospital_lead):
    """Test 5: Same physician listed at two competing hospital systems triggers a CRITICAL cross-affiliation conflict."""
    competing_lead = LeadRecord(
        lead_id="LEAD-COMPETING-999",
        organization=NormalizedOrganization(
            raw_name="Apollo Hospital Systems",
            normalized_name="Apollo Hospital",
            canonical_name="Apollo Hospital",
            organization_type="Multispecialty Hospital",
            city="Bengaluru",
        ),
        contact=NormalizedContact(
            raw_name="Dr. Sudarshan Ballal",
            first_name="Sudarshan",
            last_name="Ballal",
            full_name="Dr. Sudarshan Ballal",
        ),
        email=ValidatedEmail(raw_email="s.ballal@apollo.org", is_valid=True),
        phone=ValidatedPhone(raw_phone="+918025000000", is_valid=True),
    )

    result = verification_service.verify_lead(
        lead=legitimate_hospital_lead,
        competing_leads_for_contact=[competing_lead],
    )

    cross_conflicts = [c for c in result.conflicts if c.field_name == "contact_affiliation"]
    assert len(cross_conflicts) == 1
    assert cross_conflicts[0].severity == ConflictSeverity.CRITICAL
    assert result.overall_verification_status == VerificationStatus.CONFLICTING
    assert result.requires_human_review is True


def test_hospital_branch_different_campuses(verification_service, legitimate_hospital_lead):
    """Test 6: Distinct hospital campuses under the same parent network generate an INFO conflict without requiring human review."""
    crm_branch_lead = LeadRecord(
        lead_id="CRM-BRANCH-REF",
        organization=NormalizedOrganization(
            raw_name="Manipal Hospital Jayanagar",
            normalized_name="Manipal Hospital, Jayanagar",
            canonical_name="Manipal Hospital",
            branch_name="Jayanagar",
            city="Bengaluru",
        ),
        contact=NormalizedContact(raw_name="Admin", first_name="Admin", last_name="User", full_name="Admin"),
        email=ValidatedEmail(raw_email="info.jayanagar@manipalhospitals.com", is_valid=True),
        phone=ValidatedPhone(raw_phone="+918025001111", is_valid=True),
    )

    result = verification_service.verify_lead(
        lead=legitimate_hospital_lead,
        crm_benchmark_lead=crm_branch_lead,
    )

    branch_conflicts = [c for c in result.conflicts if c.field_name == "branch_name"]
    assert len(branch_conflicts) == 1
    assert branch_conflicts[0].severity == ConflictSeverity.INFO
    assert branch_conflicts[0].requires_human_review is False


def test_distributor_with_missing_registration(verification_service):
    """Test 7: Pharmaceutical distributor with manual entry and no statutory registration requires registration documents."""
    dist_lead = LeadRecord(
        lead_id="VERIF-TEST-DIST",
        organization=NormalizedOrganization(
            raw_name="Apex Pharma Distributors & Supply Agency",
            normalized_name="Apex Pharma Distributors",
            canonical_name="Apex Pharma Distributors",
            organization_type="Pharmaceutical Distributor",
            city="Surat",
            metadata=FieldMetadata(
                confidence=0.60,
                provenance=ProvenanceType.MANUAL_ENTRY,
                verification_status=Phase1VerificationStatus.UNVERIFIED,
            ),
        ),
        contact=NormalizedContact(
            raw_name="Rajesh Patel",
            first_name="Rajesh",
            last_name="Patel",
            full_name="Rajesh Patel",
            designation="Proprietor",
        ),
        email=ValidatedEmail(raw_email="apex.pharma.surat@yahoo.com", is_valid=True, is_free_provider=True),
        phone=ValidatedPhone(raw_phone="+919825099887", is_valid=True),
    )

    result = verification_service.verify_lead(dist_lead)

    assert result.organization_verification.status in (VerificationStatus.PARTIALLY_VERIFIED, VerificationStatus.UNVERIFIED)
    assert any("registration" in a.lower() or "licensing" in a.lower() for a in result.recommended_actions)


def test_independence_high_commercial_priority_low_trust(verification_service, qualification_service):
    """Test 8: High commercial priority (Phase 2) combined with Low verification trust (Phase 3) demonstrates subsystem independence."""
    # Lead with massive budget (₹5 Crore) + active tender, but invalid phone, unverified email, degraded OCR
    shaky_lead = LeadRecord(
        lead_id="INDEP-TEST-HIGH-PRIO-LOW-TRUST",
        organization=NormalizedOrganization(
            raw_name="City Mega Hospital",
            normalized_name="City Mega Hospital",
            canonical_name="City Mega Hospital",
            organization_type="Multispecialty Hospital",
            city="Delhi",
            metadata=FieldMetadata(confidence=0.45, provenance=ProvenanceType.OCR_FALLBACK),
        ),
        contact=NormalizedContact(
            raw_name="Dr. Unknown",
            first_name="Unknown",
            last_name="Contact",
            full_name="Dr. Unknown",
            metadata=FieldMetadata(confidence=0.40, provenance=ProvenanceType.OCR_FALLBACK),
        ),
        email=ValidatedEmail(raw_email="invalid..email@@domain", is_valid=False, error_message="Malformed email syntax"),
        phone=ValidatedPhone(raw_phone="12345", is_valid=False, error_message="Invalid phone length"),
        product_interest=["OncoShield-500", "Immunotex-mAb"],
        estimated_budget=50000000.0,  # ₹5 Crore
    )
    context = QualificationContext(
        purchase_intent="Immediate Tender / Evaluation",
        urgency="Immediate (< 30 days)",
    )

    # Phase 2: Commercial Opportunity
    qual_res = qualification_service.qualify_lead(shaky_lead, context)
    assert qual_res.priority_category == PriorityCategory.HIGH
    assert qual_res.overall_score >= 75.0

    # Phase 3: Information Trustworthiness
    verif_res = verification_service.verify_lead(shaky_lead)
    assert verif_res.overall_verification_status in (VerificationStatus.INVALID, VerificationStatus.UNVERIFIED, VerificationStatus.PENDING_REVIEW)
    assert verif_res.overall_trust_score < 60.0
    assert verif_res.requires_human_review is True
    # The two scores operate on independent dimensions!


def test_independence_low_commercial_priority_high_trust(verification_service, qualification_service):
    """Test 9: Low commercial priority (Phase 2) combined with High verification trust (Phase 3)."""
    # Small community clinic with ₹1 Lakh budget, but verified document extraction, validated email, matching domain, valid E.164
    small_verified_lead = LeadRecord(
        lead_id="INDEP-TEST-LOW-PRIO-HIGH-TRUST",
        organization=NormalizedOrganization(
            raw_name="Kaveri Community Health Center",
            normalized_name="Kaveri Community Clinic",
            canonical_name="Kaveri Clinic",
            organization_type="Clinic",
            city="Bengaluru",
            metadata=FieldMetadata(
                confidence=0.98,
                provenance=ProvenanceType.DOCUMENT_EXTRACTION,
                document_id="DOC-REGISTRY-CLINIC-2026.pdf",
            ),
        ),
        contact=NormalizedContact(
            raw_name="Dr. Mohan Kumar",
            salutation="Dr.",
            first_name="Mohan",
            last_name="Kumar",
            full_name="Dr. Mohan Kumar",
            designation="Consultant Physician",
            metadata=FieldMetadata(confidence=0.97, provenance=ProvenanceType.DOCUMENT_EXTRACTION),
        ),
        email=ValidatedEmail(
            raw_email="mohan.k@kavericlinic.org",
            normalized_email="mohan.k@kavericlinic.org",
            is_valid=True,
            domain="kavericlinic.org",
            is_free_provider=False,
            metadata=FieldMetadata(confidence=0.99),
        ),
        phone=ValidatedPhone(
            raw_phone="+91 98450 11223",
            e164_format="+919845011223",
            is_valid=True,
            country_code="IN",
            phone_type="mobile",
            metadata=FieldMetadata(confidence=0.98),
        ),
        product_interest=[],
        estimated_budget=100000.0,  # ₹1 Lakh
    )
    context = QualificationContext(
        purchase_intent="General Inquiry / Academic Literature",
        engagement_type="Cold Import",
    )

    # Phase 2: Commercial Opportunity (Modest score, not High Priority)
    qual_res = qualification_service.qualify_lead(small_verified_lead, context)
    assert qual_res.priority_category in (PriorityCategory.LOW, PriorityCategory.MEDIUM)
    assert qual_res.overall_score <= 55.0

    # Phase 3: Information Trustworthiness (High Trust, Verified)
    verif_res = verification_service.verify_lead(small_verified_lead)
    assert verif_res.overall_trust_score >= 80.0
    assert verif_res.trust_category == TrustCategory.HIGH_TRUST
    assert verif_res.contact_verification.status == VerificationStatus.VERIFIED


def test_trust_score_arithmetic_and_configurable_weights(legitimate_hospital_lead):
    """Test 10: Mathematical precision of weighted contributions and configuration validation."""
    custom_weights = TrustWeightsConfig(
        organization_identity_evidence=35.0,
        contact_reliability=25.0,
        domain_alignment=15.0,
        location_consistency=10.0,
        evidence_quality=10.0,
        information_consistency=5.0,
    )
    custom_thresholds = TrustThresholdsConfig(high_threshold=80.0, moderate_threshold=55.0)

    svc = LeadVerificationService(default_weights=custom_weights, default_thresholds=custom_thresholds)
    res = svc.verify_lead(legitimate_hospital_lead)

    sum_contributions = sum(d.weighted_contribution for d in res.dimension_scores.values())
    assert abs(sum_contributions - res.overall_trust_score) < 0.2
    assert res.dimension_scores["organization_identity_evidence"].weight == 35.0

    # Invalid weights rejecting non-100 sum
    with pytest.raises(ValueError, match="Trust weights must sum to 100.0"):
        TrustWeightsConfig(
            organization_identity_evidence=20.0,
            contact_reliability=20.0,
            domain_alignment=20.0,
            location_consistency=20.0,
            evidence_quality=20.0,
            information_consistency=20.0,  # Sum = 120
        )


def test_batch_verification(verification_service):
    """Test 11: Batch verification across multiple synthetic records with benchmark mapping."""
    synthetic_path = Path("AI/data/synthetic/leads.json")
    if not synthetic_path.exists():
        pytest.skip("Synthetic leads file not found.")

    with open(synthetic_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    leads = [LeadRecord(**item) for item in data]
    results = verification_service.batch_verify(leads)

    assert len(results) == len(leads)
    for res in results:
        assert 0.0 <= res.overall_trust_score <= 100.0
        assert res.trust_category in [
            TrustCategory.HIGH_TRUST,
            TrustCategory.MODERATE_TRUST,
            TrustCategory.LOW_TRUST,
            TrustCategory.INSUFFICIENT_EVIDENCE,
        ]
        assert len(res.dimension_scores) == 6
        assert len(res.evidence_chain) > 0
        assert len(res.recommended_actions) > 0
