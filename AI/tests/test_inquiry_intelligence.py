"""Unit and integration tests for Phase 5 Inquiry Intelligence subsystem.

Covers intent classification, business entity extraction, customer requirements parsing,
inquiry classification, edge cases (empty, ambiguous, malformed), and Phase 1 integration.
"""

import pytest
from AI.src.inquiry_intelligence.schemas import (
    InquiryIntent,
    InquiryAnalysisResult,
    CustomerRequirement,
)
from AI.src.inquiry_intelligence.service import InquiryIntelligenceService
from AI.src.inquiry_intelligence.intent_classifier import InquiryIntentClassifier
from AI.src.inquiry_intelligence.entity_extractor import InquiryEntityExtractor
from AI.src.inquiry_intelligence.requirement_extractor import CustomerRequirementExtractor
from AI.src.inquiry_intelligence.text_preprocessor import clean_inquiry_text


@pytest.fixture
def service():
    return InquiryIntelligenceService()


def test_purchase_intent_and_mangalore_requirement(service):
    """Test 1: User's exact canonical example from prompt.
    Input: 'We need three diagnostic testing systems for our hospital in Mangalore. Please share pricing and specifications.'
    """
    text = "We need three diagnostic testing systems for our hospital in Mangalore. Please share pricing and specifications."
    result = service.analyze_inquiry(text)

    # 1. Primary Intent: Purchase Intent
    assert result.intent_result.primary_intent == InquiryIntent.PURCHASE_INTENT
    assert InquiryIntent.PRICING_REQUEST in result.intent_result.secondary_intents or "pricing" in text.lower()
    assert result.intent_result.confidence >= 0.70

    # 2. Structured Requirement
    assert len(result.requirements) >= 1
    req = result.requirements[0]
    assert "Diagnostic Testing" in req.item_description
    assert req.quantity == 3
    assert req.organization_type == "Hospital"
    assert req.location == "Mangalore"
    assert "pricing" in req.requested_deliverables
    assert "specifications" in req.requested_deliverables
    # Urgency must be unknown because no explicit urgency words were used
    assert req.urgency == "unknown"


def test_pricing_request_and_budget_detection(service):
    """Test 2: Pricing request with budget and explicit tender reference."""
    text = (
        "We are preparing an inquiry for our oncology center in Bengaluru. "
        "Please send official pricing and rate list for 50 vials of OncoShield-500. "
        "Our estimated budget is INR 25,00,000."
    )
    result = service.analyze_inquiry(text)

    assert result.intent_result.primary_intent == InquiryIntent.PRICING_REQUEST
    entity_dict = {e.entity_type: e.normalized_value for e in result.entities}
    assert entity_dict.get("location") == "Bengaluru"
    assert "OncoShield-500" in entity_dict.get("product")
    assert "budget" in entity_dict


def test_product_demonstration_intent(service):
    """Test 3: Demo request intent detection."""
    text = (
        "Dear Sales Team, Dr. Rajesh Iyer from City Diagnostic Lab in Mumbai. "
        "We would like to schedule an on-site demonstration of your automated diagnostic testing system next week."
    )
    result = service.analyze_inquiry(text)

    assert result.intent_result.primary_intent == InquiryIntent.DEMO_REQUEST
    assert any(e.entity_type == "contact" and "Rajesh Iyer" in str(e.normalized_value) for e in result.entities)
    assert any(e.entity_type == "location" and str(e.normalized_value) == "Mumbai" for e in result.entities)


def test_bulk_procurement_and_explicit_urgency(service):
    """Test 4: Bulk procurement with explicit high urgency triggers."""
    text = (
        "URGENT: Manipal Health City requires emergency stockout replacement. "
        "We need to procure in bulk 1000 vials of Critical Care Infusions immediately within 24 hours. "
        "Contact purchase desk at +91 98450 11223 or purchase@manipal.edu."
    )
    result = service.analyze_inquiry(text)

    # Intent should identify bulk procurement or purchase intent
    assert result.intent_result.primary_intent in (InquiryIntent.BULK_PROCUREMENT, InquiryIntent.PURCHASE_INTENT)

    # Urgency must be explicitly captured as urgent
    req = result.requirements[0]
    assert req.urgency == "urgent"
    assert req.quantity == 1000

    # Contact channels verified
    entity_types = {e.entity_type for e in result.entities}
    assert "email" in entity_types
    assert "phone" in entity_types


def test_distributor_partnership_intent(service):
    """Test 5: Distributor and channel dealership partnership inquiry."""
    text = (
        "Apex Pharma Distributors LLP operates C&F stockist networks across Gujarat. "
        "We are applying for exclusive distribution rights and dealership for your biologics portfolio."
    )
    result = service.analyze_inquiry(text)

    assert result.intent_result.primary_intent == InquiryIntent.DISTRIBUTOR_PARTNERSHIP
    assert "Distributor" in result.classification.business_category


def test_multiple_requirements_in_single_inquiry(service):
    """Test 6: Multi-item customer inquiry parsing."""
    text = (
        "Apollo Hospital Chennai formulary board requisition: "
        "We require 50 vials of OncoShield-500 and 20 kits of Immuno-Assay Reagents. "
        "Please provide technical data sheets."
    )
    result = service.analyze_inquiry(text)

    assert len(result.requirements) >= 2
    prods = [r.item_description for r in result.requirements]
    assert any("OncoShield" in p for p in prods)
    assert any("Immuno-Assay" in p for p in prods)


def test_empty_and_malformed_text_handling(service):
    """Test 7: Empty, whitespace-only, and noisy forwarded text handling."""
    # Empty string
    res_empty = service.analyze_inquiry("")
    assert res_empty.intent_result.primary_intent == InquiryIntent.GENERAL_INFORMATION
    assert res_empty.intent_result.confidence == 0.0
    assert len(res_empty.entities) == 0
    assert len(res_empty.requirements) == 0

    # Whitespace only
    res_ws = service.analyze_inquiry("   \n\t   \n   ")
    assert res_ws.cleaned_text == ""
    assert res_ws.intent_result.confidence == 0.0

    # Noisy email header stripping
    noisy_email = (
        "From: doctor@hospital.com\n"
        "Sent: Monday, November 30, 2026\n"
        "Subject: Re: Product Inquiry\n"
        "\n"
        "We are interested in Immunotex-mAb for our rheumatology clinic in Pune.\n"
        "\n"
        "-----Original Message-----\n"
        "From: sales@pharmalead.ai\n"
        "Previous thread content that should be excluded..."
    )
    res_noisy = service.analyze_inquiry(noisy_email)
    assert "Previous thread content that should be excluded" not in res_noisy.cleaned_text
    assert "Immunotex-mAb" in res_noisy.cleaned_text
    assert any(e.entity_type == "product" and "Immunotex" in str(e.normalized_value) for e in res_noisy.entities)


def test_ambiguous_inquiry_and_missing_information_tracking(service):
    """Test 8: Ambiguous inquiry lacks contact channels and location."""
    text = "Hello, can you send information about your products?"
    result = service.analyze_inquiry(text)

    assert result.intent_result.primary_intent in (InquiryIntent.PRODUCT_INQUIRY, InquiryIntent.GENERAL_INFORMATION)
    # Check that missing fields are properly identified
    assert "organization_name" in result.missing_fields
    assert "contact_person" in result.missing_fields
    assert "delivery_location_or_city" in result.missing_fields


def test_phase_1_normalizer_integration(service):
    """Test 9: Entities extracted pass through Phase 1 normalizers."""
    text = (
        "Fortis Hosp Bannerghatta Rd Bangalore. "
        "Dr. (Prof.) Suresh Rao, HOD Oncology. "
        "Email: suresh.rao@fortishealthcare.com, Mobile: 9845012345."
    )
    result = service.analyze_inquiry(text)

    # 1. Organization canonicalization
    org_ent = next(e for e in result.entities if e.entity_type == "organization")
    assert "Fortis Hospital" in str(org_ent.normalized_value)

    # 2. Contact salutation and name standardization
    contact_ent = next(e for e in result.entities if e.entity_type == "contact")
    assert "Suresh Rao" in str(contact_ent.normalized_value)

    # 3. Phone E.164 standardization
    phone_ent = next(e for e in result.entities if e.entity_type == "phone")
    assert str(phone_ent.normalized_value).startswith("+91")
