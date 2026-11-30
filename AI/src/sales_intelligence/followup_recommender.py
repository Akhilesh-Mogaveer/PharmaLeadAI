"""Follow-up Recommendation Engine for commercial pharmaceutical sales.

Generates prioritised, actionable next-steps based on customer intent,
qualification priority, verification trust, and missing evidence gaps.
"""

from __future__ import annotations
import uuid
from typing import Optional, List, Dict, Any

from ..lead_intelligence.schemas import LeadRecord
from ..lead_qualification.schemas import LeadQualificationResult, PriorityCategory
from ..lead_verification.schemas import LeadVerificationResult, TrustCategory
from ..inquiry_intelligence.schemas import InquiryAnalysisResult, InquiryIntent
from .schemas import FollowupRecommendation


class FollowupRecommender:
    """Recommends actionable sales follow-ups with concrete commercial rationale."""

    def __init__(self) -> None:
        pass

    def recommend_actions(
        self,
        lead: LeadRecord,
        qualification_result: Optional[LeadQualificationResult] = None,
        verification_result: Optional[LeadVerificationResult] = None,
        inquiry_analysis: Optional[InquiryAnalysisResult] = None,
    ) -> List[FollowupRecommendation]:
        """Generate tailored follow-up recommendations."""
        recommendations: List[FollowupRecommendation] = []

        primary_intent = inquiry_analysis.intent_result.primary_intent if inquiry_analysis else InquiryIntent.PRODUCT_INQUIRY
        comm_band = qualification_result.priority_category if qualification_result else PriorityCategory.MEDIUM
        trust_band = verification_result.trust_category if verification_result else TrustCategory.MODERATE_TRUST

        # 1. Missing Contact Info Escalation
        if not lead.email.is_valid and not lead.phone.is_valid:
            recommendations.append(
                FollowupRecommendation(
                    recommendation_id=f"REC-MISSING-CONTACT-{uuid.uuid4().hex[:6].upper()}",
                    action_type="Acquire Verified Contact Channel",
                    priority="High",
                    recommended_action="Contact institution reception or verify physician department directory to obtain valid direct email and phone number.",
                    rationale="Lead currently lacks a validated communication channel, blocking automated commercial correspondence.",
                    suggested_channel="Phone Call",
                    due_timeline="Within 24 hours",
                )
            )

        # 2. Intent-Specific Follow-Up Actions
        if primary_intent == InquiryIntent.PRICING_REQUEST:
            recommendations.append(
                FollowupRecommendation(
                    recommendation_id=f"REC-PRICING-{uuid.uuid4().hex[:6].upper()}",
                    action_type="Dispatch Official Price Quotation",
                    priority="High",
                    recommended_action="Prepare formal commercial quotation including institutional tiered discounts and share with purchasing committee.",
                    rationale="Customer explicitly requested pricing and commercial terms.",
                    suggested_channel="Email",
                    due_timeline="Within 24 hours",
                )
            )
        elif primary_intent == InquiryIntent.DEMO_REQUEST:
            recommendations.append(
                FollowupRecommendation(
                    recommendation_id=f"REC-DEMO-{uuid.uuid4().hex[:6].upper()}",
                    action_type="Schedule On-Site Product Demonstration",
                    priority="High",
                    recommended_action="Assign a Clinical Application Specialist to coordinate equipment availability and schedule an on-site demonstration.",
                    rationale="Prospect explicitly requested an evaluation unit or live demonstration.",
                    suggested_channel="Phone Call",
                    due_timeline="Within 48 hours",
                )
            )
        elif primary_intent == InquiryIntent.TENDER_RFQ:
            recommendations.append(
                FollowupRecommendation(
                    recommendation_id=f"REC-TENDER-{uuid.uuid4().hex[:6].upper()}",
                    action_type="Review RFQ Tender Dossier",
                    priority="Immediate",
                    recommended_action="Download tender document, evaluate eligibility criteria, and convene commercial bidding desk.",
                    rationale="Formal tender/RFQ inquiry identified with competitive bidding deadlines.",
                    suggested_channel="Escalation",
                    due_timeline="Immediate (Same Day)",
                )
            )
        elif primary_intent == InquiryIntent.DISTRIBUTOR_PARTNERSHIP:
            recommendations.append(
                FollowupRecommendation(
                    recommendation_id=f"REC-DIST-{uuid.uuid4().hex[:6].upper()}",
                    action_type="Channel Due Diligence & Onboarding",
                    priority="Medium",
                    recommended_action="Send Distributor Application Dossier and perform trade reference / drug license verification.",
                    rationale="Inquiry represents a channel distribution / dealership partnership opportunity.",
                    suggested_channel="Email",
                    due_timeline="Within 3 business days",
                )
            )
        elif primary_intent == InquiryIntent.PURCHASE_INTENT:
            recommendations.append(
                FollowupRecommendation(
                    recommendation_id=f"REC-PURCHASE-{uuid.uuid4().hex[:6].upper()}",
                    action_type="Confirm Stock & Sourcing Timeline",
                    priority="High",
                    recommended_action="Verify batch availability in nearest regional warehouse and provide delivery logistics commitments.",
                    rationale="Customer demonstrated explicit intent to purchase target pharmaceuticals.",
                    suggested_channel="Email",
                    due_timeline="Within 24 hours",
                )
            )

        # 3. High Priority / Large Commercial Account Follow-Up
        if comm_band == PriorityCategory.HIGH and primary_intent != InquiryIntent.TENDER_RFQ:
            recommendations.append(
                FollowupRecommendation(
                    recommendation_id=f"REC-FIELD-VISIT-{uuid.uuid4().hex[:6].upper()}",
                    action_type="Schedule Key Account Field Visit",
                    priority="Medium",
                    recommended_action="Brief Regional Sales Executive to conduct an in-person meeting with Head of Department / Formulary In-Charge.",
                    rationale="High commercial qualification score indicates strong organizational tier and high conversion value.",
                    suggested_channel="Field Sales Visit",
                    due_timeline="Within 5 business days",
                )
            )

        # 4. Low Trust / Data Discrepancy Escalation
        if trust_band in (TrustCategory.LOW_TRUST, TrustCategory.INSUFFICIENT_EVIDENCE):
            recommendations.append(
                FollowupRecommendation(
                    recommendation_id=f"REC-VERIFY-{uuid.uuid4().hex[:6].upper()}",
                    action_type="Perform Independent Entity Verification",
                    priority="High",
                    recommended_action="Cross-reference hospital registration and physician medical council registry ID before issuing credit terms.",
                    rationale="Lead has low verification trust score or unconfirmed institutional affiliation.",
                    suggested_channel="Escalation",
                    due_timeline="Prior to contract sign-off",
                )
            )

        # Fallback if no specific triggers hit
        if not recommendations:
            recommendations.append(
                FollowupRecommendation(
                    recommendation_id=f"REC-DEFAULT-{uuid.uuid4().hex[:6].upper()}",
                    action_type="Follow Up with Product Brochure",
                    priority="Medium",
                    recommended_action="Share product catalog specifications and follow up within 3 days.",
                    rationale="Standard exploratory commercial inquiry.",
                    suggested_channel="Email",
                    due_timeline="Within 48 hours",
                )
            )

        return recommendations
