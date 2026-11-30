"""Comprehensive unit tests for PharmaLead AI Phase 1 Lead Intelligence.

Tests normalization, validation, exact/fuzzy duplicate detection,
hospital branch network matching, and evidence gap intelligence.
"""

import sys
import unittest
from pathlib import Path

# Ensure AI/ directory is on sys.path
ai_root = Path(__file__).resolve().parent.parent
if str(ai_root) not in sys.path:
    sys.path.insert(0, str(ai_root))

from src.lead_intelligence.schemas import (
    ProvenanceType,
    VerificationStatus,
    DuplicateMatchType,
    LeadRecord,
)
from src.lead_intelligence.normalizer import (
    normalize_organization_name,
    normalize_contact_name,
    validate_email,
    validate_phone,
)
from src.lead_intelligence.duplicate_detector import (
    string_similarity,
    compare_leads,
    find_duplicates,
)
from src.lead_intelligence.evidence_gap import (
    analyze_evidence_gaps,
)


class TestLeadIntelligenceNormalization(unittest.TestCase):
    """Test suite for organizational and HCP contact normalization."""

    def test_organization_normalization_legal_and_abbreviations(self):
        raw = "Apollo Hosp & Rsch Ctr Pvt Ltd"
        org = normalize_organization_name(raw, city="Bengaluru")
        self.assertEqual(org.canonical_name, "Apollo Hospital & Research Center")
        self.assertEqual(org.organization_type, "Hospital")
        self.assertEqual(org.city, "Bengaluru")
        self.assertEqual(org.metadata.confidence, 0.95)

    def test_organization_normalization_branch_detection(self):
        raw = "Manipal Hospital, Whitefield Campus"
        org = normalize_organization_name(raw, city="Bengaluru")
        self.assertEqual(org.canonical_name, "Manipal Hospital")
        self.assertEqual(org.branch_name, "Whitefield")
        self.assertEqual(org.organization_type, "Hospital")

    def test_organization_classification(self):
        clinic = normalize_organization_name("LifeCare Specialty Clinic")
        self.assertEqual(clinic.organization_type, "Clinic")

        institute = normalize_organization_name("National Cancer Research Institute")
        self.assertEqual(institute.organization_type, "Research Institute")

        diagnostic = normalize_organization_name("Metropolis Diagnostic Lab")
        self.assertEqual(diagnostic.organization_type, "Diagnostic Center")

    def test_contact_normalization_medical_titles(self):
        contact1 = normalize_contact_name("Prof. Dr. Ramesh Rao", raw_designation="HOD Oncology")
        self.assertEqual(contact1.salutation, "Prof. Dr.")
        self.assertEqual(contact1.first_name, "Ramesh")
        self.assertEqual(contact1.last_name, "Rao")
        self.assertEqual(contact1.full_name, "Prof. Dr. Ramesh Rao")
        self.assertEqual(contact1.department, "Oncology")
        self.assertIn("Head of Department", contact1.designation)

        contact2 = normalize_contact_name("Dr. Sunita Deshmukh", raw_designation="CMO")
        self.assertEqual(contact2.salutation, "Dr.")
        self.assertEqual(contact2.first_name, "Sunita")
        self.assertEqual(contact2.last_name, "Deshmukh")
        self.assertEqual(contact2.designation, "Chief Medical Officer")


class TestLeadIntelligenceValidation(unittest.TestCase):
    """Test suite for institutional email and phone number validation."""

    def test_email_validation_institutional(self):
        res = validate_email("ramesh.rao@manipalhospitals.com")
        self.assertTrue(res.is_valid)
        self.assertEqual(res.normalized_email, "ramesh.rao@manipalhospitals.com")
        self.assertFalse(res.is_free_provider)
        self.assertIsNone(res.error_message)

    def test_email_typo_correction(self):
        res = validate_email("dr.rahul@gmial.com")
        self.assertTrue(res.is_valid)
        self.assertEqual(res.normalized_email, "dr.rahul@gmail.com")
        self.assertTrue(res.is_free_provider)

    def test_email_invalid_syntax(self):
        res = validate_email("invalid_email_at_hospital")
        self.assertFalse(res.is_valid)
        self.assertIsNotNone(res.error_message)

    def test_phone_validation_indian_mobile(self):
        # 10 digit
        res1 = validate_phone("9845012345")
        self.assertTrue(res1.is_valid)
        self.assertEqual(res1.e164_format, "+919845012345")
        self.assertEqual(res1.phone_type, "mobile")

        # 11 digit with leading zero
        res2 = validate_phone("09845012345")
        self.assertTrue(res2.is_valid)
        self.assertEqual(res2.e164_format, "+919845012345")

        # Formatted with spaces and country code
        res3 = validate_phone("+91 99001 98765")
        self.assertTrue(res3.is_valid)
        self.assertEqual(res3.e164_format, "+919900198765")

    def test_phone_invalid(self):
        res = validate_phone("12345")
        self.assertFalse(res.is_valid)
        self.assertIsNone(res.e164_format)


class TestDuplicateDetectionAndBranchMatching(unittest.TestCase):
    """Test suite for exact duplicates, fuzzy matches, and hospital branch networks."""

    def setUp(self):
        # Anchor Lead 1
        self.lead1 = LeadRecord(
            lead_id="LEAD-001",
            organization=normalize_organization_name("Manipal Hospital, Old Airport Road", city="Bengaluru"),
            contact=normalize_contact_name("Dr. Ramesh Rao", raw_designation="Head of Oncology"),
            email=validate_email("ramesh.rao@manipalhospitals.com"),
            phone=validate_phone("9845012345"),
            territory="South-KA-BLR",
            product_interest=["OncoShield-500"],
        )

        # Exact duplicate of Lead 1 (same email, different phone formatting)
        self.lead2 = LeadRecord(
            lead_id="LEAD-002",
            organization=normalize_organization_name("Manipal Hospital (Old Airport Rd)", city="Bengaluru"),
            contact=normalize_contact_name("Dr. Ramesh Rao", raw_designation="HOD Oncology"),
            email=validate_email("ramesh.rao@manipalhospitals.com"),
            phone=validate_phone("+91-98450-12345"),
            territory="South-KA-BLR",
            product_interest=["OncoShield-500"],
        )

        # Fuzzy duplicate of Lead 1 (typo in contact and slight variation in org name)
        self.lead3 = LeadRecord(
            lead_id="LEAD-003",
            organization=normalize_organization_name("Manipal Hospital, Old Airport Rd", city="Bengaluru"),
            contact=normalize_contact_name("Dr. Rmesh Rao", raw_designation="Head of Oncology"),
            email=validate_email("dr.ramesh.rao@gmail.com"),
            phone=validate_phone("9845012349"),
            territory="South-KA-BLR",
            product_interest=["OncoShield-500"],
        )

        # Branch relationship (same hospital network brand, different campus & contact)
        self.lead4 = LeadRecord(
            lead_id="LEAD-004",
            organization=normalize_organization_name("Manipal Hospital, Whitefield", city="Bengaluru"),
            contact=normalize_contact_name("Prof. Sunita Deshmukh", raw_designation="Head of Cardiology"),
            email=validate_email("sunita.deshmukh@manipalhospitals.com"),
            phone=validate_phone("9900198765"),
            territory="South-KA-BLR",
            product_interest=["CardioVasc-XL"],
        )

    def test_exact_duplicate_detection(self):
        match = compare_leads(self.lead2, self.lead1)
        self.assertEqual(match.match_type, DuplicateMatchType.EXACT_MATCH)
        self.assertTrue(match.is_duplicate)
        self.assertEqual(match.overall_confidence, 1.0)
        self.assertIn("email match", match.explanation.lower())

    def test_fuzzy_duplicate_detection(self):
        match = compare_leads(self.lead3, self.lead1)
        self.assertEqual(match.match_type, DuplicateMatchType.FUZZY_MATCH)
        self.assertTrue(match.is_duplicate)
        self.assertGreaterEqual(match.overall_confidence, 0.80)

    def test_branch_relationship_matching(self):
        match = compare_leads(self.lead4, self.lead1)
        self.assertEqual(match.match_type, DuplicateMatchType.BRANCH_RELATIONSHIP)
        self.assertFalse(match.is_duplicate)  # Not duplicate personnel, but linked institutional campus!
        self.assertIn("branch/campus", match.explanation.lower())


class TestEvidenceGapAnalysis(unittest.TestCase):
    """Test suite for evidence completeness and data deficit auditing."""

    def test_complete_verified_lead_gap_report(self):
        lead = LeadRecord(
            lead_id="LEAD-001",
            organization=normalize_organization_name("Manipal Hospital", city="Bengaluru"),
            contact=normalize_contact_name("Dr. Ramesh Rao", raw_designation="Head of Oncology"),
            email=validate_email("ramesh.rao@manipalhospitals.com"),
            phone=validate_phone("9845012345"),
            product_interest=["OncoShield-500"],
        )
        report = analyze_evidence_gaps(lead)
        self.assertEqual(report.data_completeness_score, 1.0)
        self.assertEqual(len(report.missing_critical_fields), 0)
        self.assertEqual(len(report.low_confidence_fields), 0)

    def test_incomplete_lead_gap_report(self):
        incomplete_lead = LeadRecord(
            lead_id="LEAD-005",
            organization=normalize_organization_name("Apex Specialty Clinic", city=None, confidence=0.62),
            contact=normalize_contact_name("Dr. K. Anand", raw_designation=None, confidence=0.58),
            email=validate_email("anand.apex@gmail.com", confidence=0.65),
            phone=validate_phone("", confidence=0.0),  # Missing phone
            product_interest=[],                     # Missing product interest
        )
        report = analyze_evidence_gaps(incomplete_lead)
        self.assertLess(report.data_completeness_score, 0.70)
        self.assertIn("phone", report.missing_critical_fields)
        self.assertTrue(report.requires_human_verification)
        self.assertGreater(len(report.low_confidence_fields), 0)
        self.assertGreater(len(report.recommended_actions), 0)


if __name__ == "__main__":
    unittest.main()
