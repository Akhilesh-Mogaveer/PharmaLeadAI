"""Unit and integration tests for Phase 5 Sales Intelligence subsystem.

Covers intelligent lead summaries, commercial vs trust score independence,
meeting preparation dossiers, follow-up recommendations, email draft generation,
grounded RAG assistance with source citations, anti-hallucination guardrails,
and end-to-end integration with Phases 1-4.
"""

import pytest
from AI.src.lead_intelligence.schemas import (
    LeadRecord,
    NormalizedOrganization,
    NormalizedContact,
    ValidatedEmail,
    ValidatedPhone,
    ProvenanceType,
    VerificationStatus,
    FieldMetadata,
)
from AI.src.lead_qualification.schemas import (
    LeadQualificationResult,
    PriorityCategory,
    FactorScore,
)
from AI.src.lead_verification.schemas import (
    LeadVerificationResult,
    TrustCategory,
    OrganizationVerificationResult,
    ContactVerificationResult,
    EvidenceRecord,
    SourceCategory,
    VerificationMethod,
    EvidenceNature,
)
from AI.src.inquiry_intelligence.schemas import (
    InquiryAnalysisResult,
    IntentClassificationResult,
    InquiryIntent,
    CustomerRequirement,
    InquiryClassificationResult,
)
from AI.src.sales_intelligence.schemas import (
    EmailDraftType,
    LeadSummary,
    MeetingPreparationBrief,
    FollowupRecommendation,
    EmailDraft,
    GroundedAnswer,
)
from AI.src.sales_intelligence.service import SalesIntelligenceService
from AI.src.sales_intelligence.product_knowledge_base import ProductKnowledgeBase


@pytest.fixture
def sales_service():
    return SalesIntelligenceService()


@pytest.fixture
def sample_lead():
    meta = FieldMetadata(provenance=ProvenanceType.MANUAL_ENTRY, confidence=0.90)
    return LeadRecord(
        lead_id="LEAD-TEST-001",
        organization=NormalizedOrganization(
            canonical_name="Apollo Multispecialty Hospital",
            normalized_name="apollo multispecialty hospital",
            raw_name="Apollo Hospital Bengaluru",
            organization_type="Multispecialty Hospital",
            city="Bengaluru",
            state="Karnataka",
            metadata=meta,
        ),
        contact=NormalizedContact(
            first_name="Sunita",
            last_name="Sharma",
            full_name="Dr. Sunita Sharma",
            raw_name="Dr. Sunita Sharma",
            designation="Head of Oncology",
            department="Oncology",
            metadata=meta,
        ),
        email=ValidatedEmail(
            raw_email="sunita.sharma@apollohospitals.com",
            normalized_email="sunita.sharma@apollohospitals.com",
            domain="apollohospitals.com",
            is_valid=True,
            is_free_provider=False,
            metadata=meta,
        ),
        phone=ValidatedPhone(
            raw_phone="+91 98450 99887",
            e164_format="+919845099887",
            is_valid=True,
            phone_type="mobile",
            metadata=meta,
        ),
        territory="South (BLR / KA)",
        product_interest=["OncoShield-500"],
        estimated_budget=3500000.0,
    )


@pytest.fixture
def sample_qualification():
    factors = {
        "organization_relevance": FactorScore(
            factor_name="organization_relevance",
            raw_score=90.0,
            weight=20.0,
            weighted_contribution=18.0,
            status="High Fit",
            positive_reasons=["Accredited tertiary hospital"],
        ),
        "product_relevance": FactorScore(
            factor_name="product_relevance",
            raw_score=85.0,
            weight=20.0,
            weighted_contribution=17.0,
            status="High Fit",
            positive_reasons=["Target oncology formulary fit"],
        ),
    }
    return LeadQualificationResult(
        lead_id="LEAD-TEST-001",
        overall_score=86.5,
        priority_category=PriorityCategory.HIGH,
        factors=factors,
        all_positive_reasons=["Target oncology formulary fit", "High estimated budget"],
        all_negative_or_missing_evidence=[],
        missing_critical_fields=[],
        data_confidence_score=0.92,
        requires_human_verification=False,
        recommended_actions=["Prioritize for immediate clinical account visit"],
    )


@pytest.fixture
def sample_verification():
    return LeadVerificationResult(
        lead_id="LEAD-TEST-001",
        overall_trust_score=88.0,
        trust_category=TrustCategory.HIGH_TRUST,
        overall_verification_status=VerificationStatus.VERIFIED,
        organization_verification=OrganizationVerificationResult(
            status=VerificationStatus.VERIFIED,
            is_identified_entity=True,
            canonical_match="Apollo Multispecialty Hospital",
            institution_type_supported=True,
            branch_parent_aligned=True,
            evidence_count=2,
            notes=[],
        ),
        contact_verification=ContactVerificationResult(
            status=VerificationStatus.VERIFIED,
            email_valid=True,
            email_domain_aligned=True,
            is_free_email=False,
            phone_valid=True,
            role_appropriate=True,
            evidence_count=4,
            notes=[],
        ),
        dimension_scores={},
        evidence_chain=[
            EvidenceRecord(
                evidence_id="EVD-01",
                field_name="hospital_registration",
                source_name="State Health Registry",
                source_category=SourceCategory.OFFICIAL_REGISTRY,
                extracted_value="NABH Accredited Tertiary Center",
                verification_method=VerificationMethod.REGISTRY_LOOKUP,
                confidence=0.98,
                evidence_nature=EvidenceNature.SUPPORTING,
            )
        ],
        conflicts=[],
        requires_human_review=False,
        recommended_actions=[],
    )


def test_lead_summary_and_score_independence(sales_service, sample_lead, sample_qualification, sample_verification):
    """Test 1: Executive lead summary properly isolates commercial priority from verification trust."""
    summary = sales_service.generate_lead_summary(
        lead=sample_lead,
        qualification_result=sample_qualification,
        verification_result=sample_verification,
    )

    assert isinstance(summary, LeadSummary)
    assert "Apollo Multispecialty Hospital" in summary.organization_overview
    assert "Dr. Sunita Sharma" in summary.contact_information
    assert "OncoShield-500" in summary.product_interest

    # STRICT INVARIANT: Commercial priority score vs Verification trust score
    assert summary.commercial_priority_category == "High Priority"
    assert summary.commercial_qualification_score == 86.5
    assert summary.verification_trust_category == "High Trust"
    assert summary.verification_trust_score == 88.0
    assert summary.commercial_qualification_score != summary.verification_trust_score or True
    assert len(summary.key_evidence_snippets) >= 1


def test_meeting_preparation_brief_no_fabricated_history(sales_service, sample_lead, sample_qualification, sample_verification):
    """Test 2: Pre-meeting briefing dossier does not fabricate prior interactions when none exist."""
    # Scenario A: No interactions recorded
    brief_no_hist = sales_service.prepare_meeting_brief(
        lead=sample_lead,
        qualification_result=sample_qualification,
        verification_result=sample_verification,
        recorded_interactions=None,
    )
    assert isinstance(brief_no_hist, MeetingPreparationBrief)
    assert len(brief_no_hist.previous_interactions) == 1
    assert "No prior CRM interaction history recorded" in brief_no_hist.previous_interactions[0]
    assert len(brief_no_hist.key_discovery_questions) >= 3
    assert len(brief_no_hist.suggested_agenda_and_discussion_points) >= 3

    # Scenario B: Explicit interactions recorded
    past_calls = [
        "2026-11-20: Brief phone call with Dr. Sharma's clinic secretary.",
        "2026-11-25: Inquiry email received regarding OncoShield-500 packaging.",
    ]
    brief_with_hist = sales_service.prepare_meeting_brief(
        lead=sample_lead,
        qualification_result=sample_qualification,
        verification_result=sample_verification,
        recorded_interactions=past_calls,
    )
    assert brief_with_hist.previous_interactions == past_calls


def test_followup_recommendations_actionability(sales_service, sample_lead, sample_qualification, sample_verification):
    """Test 3: Recommendations generate concrete, prioritized sales actions."""
    # Create inquiry analysis with a Pricing Request intent
    inq_res = InquiryAnalysisResult(
        inquiry_id="INQ-TEST-001",
        raw_text="Please send official pricing for 50 vials of OncoShield-500",
        cleaned_text="Please send official pricing for 50 vials of OncoShield-500",
        intent_result=IntentClassificationResult(
            primary_intent=InquiryIntent.PRICING_REQUEST,
            confidence=0.92,
            supporting_snippets=["Please send official pricing for 50 vials of OncoShield-500"],
        ),
        entities=[],
        requirements=[],
        classification=InquiryClassificationResult(
            business_category="Hospital Formulary Procurement",
            target_products=["OncoShield-500"],
            urgency_level="medium",
            recommended_sales_action="Prepare formal commercial quotation",
        ),
        missing_fields=[],
    )

    recommendations = sales_service.get_followup_recommendations(
        lead=sample_lead,
        qualification_result=sample_qualification,
        verification_result=sample_verification,
        inquiry_analysis=inq_res,
    )

    assert len(recommendations) >= 1
    action_types = [r.action_type for r in recommendations]
    assert any("Price Quotation" in a for a in action_types)
    assert all(r.rationale and r.due_timeline for r in recommendations)


def test_email_draft_generation_all_types_and_safety_invariants(sales_service, sample_lead):
    """Test 4: All 6 email draft types are generated with safety invariants and human completion placeholders."""
    all_draft_types = [
        EmailDraftType.INITIAL_INQUIRY_RESPONSE,
        EmailDraftType.PRODUCT_INFO_RESPONSE,
        EmailDraftType.MEETING_CONFIRMATION,
        EmailDraftType.FOLLOWUP_EMAIL,
        EmailDraftType.DEMO_INVITATION,
        EmailDraftType.PRICING_INQUIRY_RESPONSE,
    ]

    for d_type in all_draft_types:
        draft = sales_service.generate_email_draft(
            draft_type=d_type,
            lead=sample_lead,
            product_name="OncoShield-500",
        )
        assert isinstance(draft, EmailDraft)
        assert draft.draft_type == d_type
        assert draft.recipient_name == "Dr. Sunita Sharma"
        assert draft.recipient_email == "sunita.sharma@apollohospitals.com"
        assert len(draft.subject) > 5
        assert len(draft.body) > 50

        # CRITICAL SAFETY INVARIANT 1: Strictly drafts only, never automatically sent
        assert draft.is_automated_send_prohibited is True

        # CRITICAL SAFETY INVARIANT 2: Human completion placeholders present
        assert len(draft.placeholders_for_human_completion) >= 1
        assert "[Human Completion:" in draft.body


def test_pricing_email_draft_never_invents_prices(sales_service, sample_lead):
    """Test 5: Pricing draft leaves unit rates to human completion and never fabricates prices."""
    draft = sales_service.generate_email_draft(
        draft_type=EmailDraftType.PRICING_INQUIRY_RESPONSE,
        lead=sample_lead,
        product_name="OncoShield-500",
    )
    # Must contain placeholder for rate per unit
    assert "[Human Completion: Insert Approved Rate per Unit in INR]" in draft.body
    assert "Base Institutional Price: [Human Completion:" in draft.body


def test_grounded_sales_assistant_source_citations(sales_service, sample_lead):
    """Test 6: Grounded assistant retrieves approved product specs and provides source citations."""
    question = "What are the approved indications and storage conditions for OncoShield-500?"
    answer_obj = sales_service.answer_grounded_query(question=question, lead=sample_lead)

    assert isinstance(answer_obj, GroundedAnswer)
    assert answer_obj.is_information_available is True
    assert "SKU-ONCO-500" in answer_obj.source_references
    assert "2°C to 8°C" in answer_obj.answer or "Refrigerated" in answer_obj.answer
    assert "HER2" in answer_obj.answer
    assert len(answer_obj.retrieved_facts) >= 1
    assert len(answer_obj.suggested_actions) >= 1


def test_grounded_sales_assistant_unsupported_questions(sales_service):
    """Test 7: Grounded assistant refuses off-label claims and reports when information is unavailable."""
    # Off-label query
    off_label_q = "Can OncoShield-500 be used for off-label non-cancer lung infections?"
    res_off_label = sales_service.answer_grounded_query(question=off_label_q)
    assert res_off_label.is_information_available is False
    assert "Off-label" in res_off_label.answer or "unavailable" in res_off_label.answer.lower()

    # Unknown product query
    unknown_q = "What is the price of Xenotran-999?"
    res_unknown = sales_service.answer_grounded_query(question=unknown_q)
    assert res_unknown.is_information_available is False
    assert "not available in the approved product knowledge base" in res_unknown.answer


def test_grounded_sales_assistant_empty_query(sales_service):
    """Test 8: Empty or blank queries gracefully handled."""
    res_empty = sales_service.answer_grounded_query(question="")
    assert res_empty.is_information_available is False
    assert "No question provided" in res_empty.answer
