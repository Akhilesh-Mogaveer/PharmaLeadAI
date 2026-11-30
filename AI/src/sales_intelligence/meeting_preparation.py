"""Meeting Preparation Assistant module.

Generates pre-meeting discovery dossiers, suggested discovery questions,
and agenda discussion points for field pharmaceutical sales representatives.
"""

from __future__ import annotations
from typing import Optional, List, Dict, Any

from ..lead_intelligence.schemas import LeadRecord
from ..lead_qualification.schemas import LeadQualificationResult
from ..lead_verification.schemas import LeadVerificationResult
from ..inquiry_intelligence.schemas import InquiryAnalysisResult
from .schemas import MeetingPreparationBrief


class MeetingPreparationAssistant:
    """Produces meeting briefs with discovery questions and actionable discussion points."""

    def __init__(self) -> None:
        pass

    def prepare_meeting_brief(
        self,
        lead: LeadRecord,
        qualification_result: Optional[LeadQualificationResult] = None,
        verification_result: Optional[LeadVerificationResult] = None,
        inquiry_analysis: Optional[InquiryAnalysisResult] = None,
        recorded_interactions: Optional[List[str]] = None,
    ) -> MeetingPreparationBrief:
        """Create a structured meeting brief without fabricating interaction history."""
        org = lead.organization
        contact = lead.contact

        # 1. Account Background
        loc_str = f" in {org.city}" if org.city else ""
        type_str = org.organization_type or "Healthcare Account"
        account_bg = (
            f"{org.canonical_name} is a {type_str}{loc_str}. "
            f"Primary point of contact is {contact.full_name}"
            f"{f' ({contact.designation})' if contact.designation else ''}."
        )

        # 2. Customer Requirements
        req_summaries: List[str] = []
        if inquiry_analysis:
            for req in inquiry_analysis.requirements:
                qty_s = f"{req.quantity} units of " if req.quantity else ""
                req_summaries.append(f"{qty_s}{req.item_description}")
        if not req_summaries:
            if lead.product_interest:
                req_summaries.append(f"Inquiry regarding {', '.join(lead.product_interest)}")
            else:
                req_summaries.append("General formulary and product exploratory inquiry.")
        cust_req = "; ".join(req_summaries)

        # 3. Product Focus
        product_focus = list(lead.product_interest)
        if inquiry_analysis:
            for p in inquiry_analysis.classification.target_products:
                if p not in product_focus:
                    product_focus.append(p)

        # 4. Previous Interactions (STRICT INVARIANT: Never fabricate!)
        prev_interactions: List[str] = []
        if recorded_interactions:
            prev_interactions.extend(recorded_interactions)
        else:
            prev_interactions.append("No prior CRM interaction history recorded. Treat this as an initial discovery engagement.")

        # 5. Qualification and Trust Assessment
        comm_band = qualification_result.priority_category.value if qualification_result else "Unassessed"
        comm_score = qualification_result.overall_score if qualification_result else 50.0
        trust_band = verification_result.trust_category.value if verification_result else "Unverified"
        trust_score = verification_result.overall_trust_score if verification_result else 50.0

        assessment = (
            f"Commercial Qualification: {comm_band} ({comm_score:.1f}/100). "
            f"Verification Trust: {trust_band} ({trust_score:.1f}/100). "
            f"{'Information independently verified.' if trust_score >= 70.0 else 'Account exhibits unverified data points requiring field validation.'}"
        )

        # 6. Key Discovery Questions
        questions: List[str] = [
            f"What is the current monthly patient volume or caseload in your department for {product_focus[0] if product_focus else 'targeted therapies'}?",
            "What is the hospital formulary review schedule or procurement committee approval timeline?",
            "Do you currently utilize biosimilar or branded alternatives, and what are your primary clinical outcome priorities?",
            "What cold-chain storage and receiving infrastructure does the hospital pharmacy operate?",
        ]

        # 7. Information Still Required
        info_required: List[str] = []
        if not lead.email.is_valid:
            info_required.append("Official institutional email address for contract delivery")
        if not lead.phone.is_valid:
            info_required.append("Direct departmental phone or mobile number")
        if not lead.estimated_budget:
            info_required.append("Estimated purchase quantity and fiscal budget allocation")
        if not org.city:
            info_required.append("Exact hospital campus address and receiving dock location")

        # 8. Suggested Agenda & Discussion Points
        agenda: List[str] = [
            "Introduction: PharmaLead AI portfolio overview and GMP cold-chain distribution credentials.",
            f"Product Deep-Dive: Clinical efficacy, safety profile, and packaging for {', '.join(product_focus) if product_focus else 'target therapies'}.",
            "Commercial & Supply Logistics: Volume discount tiers, rate contract terms, and guaranteed 48-72h turnaround.",
            "Next Steps: Dispatch sample/dossier, schedule follow-up with Pharmacy HOD, and submit formal rate quotation.",
        ]

        return MeetingPreparationBrief(
            lead_id=lead.lead_id,
            account_background=account_bg,
            customer_requirements_summary=cust_req,
            product_focus=product_focus,
            previous_interactions=prev_interactions,
            qualification_and_trust_assessment=assessment,
            key_discovery_questions=questions,
            information_still_required=info_required,
            suggested_agenda_and_discussion_points=agenda,
        )
