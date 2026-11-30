"""Intelligent Lead Summary generator.

Synthesizes Phase 1 (Normalization), Phase 2 (Qualification), Phase 3 (Verification),
and Inquiry Intelligence into an executive lead dossier, preserving strict separation
between commercial opportunity and information trustworthiness.
"""

from __future__ import annotations
import datetime
from typing import Optional, List, Dict, Any

from ..lead_intelligence.schemas import LeadRecord
from ..lead_qualification.schemas import LeadQualificationResult
from ..lead_verification.schemas import LeadVerificationResult
from ..inquiry_intelligence.schemas import InquiryAnalysisResult
from .schemas import LeadSummary


class LeadSummarizer:
    """Generates concise, factual executive lead summaries."""

    def __init__(self) -> None:
        pass

    def summarize_lead(
        self,
        lead: LeadRecord,
        qualification_result: Optional[LeadQualificationResult] = None,
        verification_result: Optional[LeadVerificationResult] = None,
        inquiry_analysis: Optional[InquiryAnalysisResult] = None,
    ) -> LeadSummary:
        """Produce an executive summary respecting commercial and verification independence."""
        org = lead.organization
        contact = lead.contact
        email = lead.email
        phone = lead.phone

        # 1. Organization Overview
        loc_str = f" in {org.city}" if org.city else ""
        branch_str = f" (Branch: {org.branch_name})" if org.branch_name else ""
        type_str = f" [{org.organization_type}]" if org.organization_type else ""
        org_overview = f"{org.canonical_name}{type_str}{branch_str}{loc_str}. Status: {org.metadata.verification_status.value}."

        # 2. Contact Information
        contact_parts = [contact.full_name]
        if contact.designation:
            contact_parts.append(f"({contact.designation})")
        if email.is_valid:
            contact_parts.append(f"Email: {email.normalized_email or email.raw_email}")
        elif email.raw_email:
            contact_parts.append(f"Email: {email.raw_email} [Invalid]")
        if phone.is_valid:
            contact_parts.append(f"Phone: {phone.e164_format}")
        contact_info = " | ".join(contact_parts)

        # 3. Product Interest
        products = list(lead.product_interest)
        if inquiry_analysis and inquiry_analysis.classification.target_products:
            for p in inquiry_analysis.classification.target_products:
                if p not in products:
                    products.append(p)

        # 4. Purchase Requirements
        requirements_list: List[str] = []
        if inquiry_analysis:
            for req in inquiry_analysis.requirements:
                qty_str = f"Qty: {req.quantity} units " if req.quantity else ""
                deliv_str = f"(Requested: {', '.join(req.requested_deliverables)})" if req.requested_deliverables else ""
                urg_str = f"[Urgency: {req.urgency}]" if req.urgency != "unknown" else ""
                requirements_list.append(f"{qty_str}{req.item_description} {deliv_str} {urg_str}".strip())
        elif lead.estimated_budget:
            requirements_list.append(f"Estimated Budget: INR {lead.estimated_budget:,.2f}")

        # 5. Commercial Qualification (Phase 2)
        comm_cat = qualification_result.priority_category.value if qualification_result else "Unassessed"
        comm_score = qualification_result.overall_score if qualification_result else 50.0

        # 6. Information Trust & Verification (Phase 3)
        # INVARIANT: Distinct from commercial qualification
        trust_cat = verification_result.trust_category.value if verification_result else "Unverified"
        trust_score = verification_result.overall_trust_score if verification_result else 50.0

        # 7. Missing Information
        missing_fields: List[str] = []
        if not email.is_valid and not phone.is_valid:
            missing_fields.append("Direct verified contact channel (Valid Email or Phone)")
        if not contact.first_name:
            missing_fields.append("Primary contact person name")
        if not org.city:
            missing_fields.append("Facility geographical location / city")
        if not products:
            missing_fields.append("Explicit product line interest")
        if inquiry_analysis and inquiry_analysis.missing_fields:
            for mf in inquiry_analysis.missing_fields:
                if mf not in missing_fields:
                    missing_fields.append(mf)

        # 8. Key Evidence Snippets
        evidence_snippets: List[str] = []
        if verification_result:
            ev_list = getattr(verification_result, "evidence_chain", None) or getattr(verification_result, "verified_evidence_records", [])
            for ev in ev_list[:4]:
                evidence_snippets.append(f"{ev.field_name}: '{ev.extracted_value}' via {ev.verification_method.value} (Confidence: {ev.confidence:.2f})")
        if inquiry_analysis and inquiry_analysis.intent_result.supporting_snippets:
            for snip in inquiry_analysis.intent_result.supporting_snippets[:2]:
                evidence_snippets.append(f"Inquiry excerpt: \"{snip}\"")

        # 9. Recommended Next Action
        rec_action = "Initiate introductory outreach."
        if inquiry_analysis:
            rec_action = inquiry_analysis.classification.recommended_sales_action
        elif qualification_result and qualification_result.recommended_actions:
            rec_action = qualification_result.recommended_actions[0]
        elif verification_result and verification_result.recommended_actions:
            rec_action = verification_result.recommended_actions[0]

        return LeadSummary(
            lead_id=lead.lead_id,
            organization_overview=org_overview,
            contact_information=contact_info,
            product_interest=products,
            purchase_requirements=requirements_list,
            commercial_priority_category=comm_cat,
            commercial_qualification_score=round(comm_score, 1),
            verification_trust_category=trust_cat,
            verification_trust_score=round(trust_score, 1),
            missing_information=missing_fields,
            key_evidence_snippets=evidence_snippets,
            recommended_next_action=rec_action,
            generated_at=datetime.datetime.now(datetime.timezone.utc).isoformat(),
        )
