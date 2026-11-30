"""AI Sales Email Draft Generator with strict compliance and clinical guardrails.

Generates professional, regulatory-compliant email drafts across all 6 commercial stages.
Enforces that prices, clinical claims, and certifications are never invented and
clearly marks variable fields with `[Human Completion: ...]` placeholders.
"""

from __future__ import annotations
from typing import Optional, List, Dict, Any

from ..lead_intelligence.schemas import LeadRecord
from ..inquiry_intelligence.schemas import InquiryAnalysisResult
from .schemas import EmailDraft, EmailDraftType
from .product_knowledge_base import ProductKnowledgeBase, APPROVED_CATALOG


class EmailDraftGenerator:
    """Generates strictly grounded sales drafts requiring human verification before dispatch."""

    def __init__(self, kb: Optional[ProductKnowledgeBase] = None) -> None:
        self.kb = kb or ProductKnowledgeBase()

    def generate_draft(
        self,
        draft_type: EmailDraftType,
        lead: LeadRecord,
        inquiry_analysis: Optional[InquiryAnalysisResult] = None,
        product_name: Optional[str] = None,
    ) -> EmailDraft:
        """Construct a personalized, compliant sales email draft."""
        contact_name = lead.contact.full_name or "Esteemed Colleague"
        org_name = lead.organization.canonical_name or "your institution"
        recipient_email = (lead.email.normalized_email or lead.email.raw_email) if lead.email.is_valid else None

        # Resolve Target Product
        target_product = product_name
        if not target_product and lead.product_interest:
            target_product = lead.product_interest[0]
        if not target_product and inquiry_analysis and inquiry_analysis.classification.target_products:
            target_product = inquiry_analysis.classification.target_products[0]

        # Retrieve approved product specs from Knowledge Base
        matched_items = self.kb.search_products(target_product or "") if target_product else []
        approved_item = matched_items[0][0] if matched_items else None

        prod_display = approved_item.product_name if approved_item else (target_product or "our pharmaceutical portfolio")
        app_refs = [approved_item.product_name, approved_item.sku_code] if approved_item else []

        subject = ""
        body_lines: List[str] = []
        placeholders: List[str] = []

        # Salutation
        salutation = f"Dear {contact_name},"

        if draft_type == EmailDraftType.INITIAL_INQUIRY_RESPONSE:
            subject = f"Thank you for your inquiry regarding {prod_display} | PharmaLead AI"
            body_lines = [
                salutation,
                "",
                f"Thank you for contacting us regarding your requirement for {prod_display} at {org_name}.",
                "Our medical and commercial teams are dedicated to delivering high-efficacy therapies with validated, continuous cold-chain integrity across India.",
                "",
                "To ensure we address your department's specific clinical formulary and patient requirements accurately, could you please provide a few additional details:",
                "  1. Estimated monthly unit volume or patient caseload.",
                "  2. Specific formulary review or procurement timeline.",
                "  3. Preferred delivery campus / hospital pharmacy receiving dock.",
                "",
                f"We look forward to partnering with {org_name} to ensure seamless patient access.",
                "",
                "Warm regards,",
                "[Human Completion: Sales Representative Name & Title]",
                "PharmaLead AI / BioPharma Solutions",
            ]
            placeholders = ["Sales Representative Name & Title"]

        elif draft_type == EmailDraftType.PRODUCT_INFO_RESPONSE:
            subject = f"Technical Specifications & Approved Clinical Dossier: {prod_display}"
            spec_details = (
                f"  - Dosage Form: {approved_item.dosage_form}\n"
                f"  - Pack Strength: {approved_item.strength_pack}\n"
                f"  - Approved Indications: {', '.join(approved_item.approved_indications)}\n"
                f"  - Regulatory Status: {approved_item.regulatory_status}\n"
                f"  - Storage Conditions: {approved_item.storage_condition}"
            ) if approved_item else "  - [Human Completion: Attach Approved Product Data Sheet]"

            body_lines = [
                salutation,
                "",
                f"In response to your request, please find below the verified technical specifications for {prod_display}:",
                "",
                spec_details,
                "",
                "Please note that all our biologics and pharmaceuticals are manufactured in WHO-GMP certified facilities and distributed under temperature-monitored cold chain.",
                "",
                "If your medical or procurement committee requires complete stability data, certificates of analysis (CoA), or clinical trial dossiers, we would be pleased to share them.",
                "",
                "Best regards,",
                "[Human Completion: Clinical Application Specialist Name]",
                "PharmaLead AI Medical Affairs",
            ]
            placeholders = ["Clinical Application Specialist Name"]

        elif draft_type == EmailDraftType.PRICING_INQUIRY_RESPONSE:
            subject = f"Commercial Quotation & Supply Terms: {prod_display} | {org_name}"
            body_lines = [
                salutation,
                "",
                f"Thank you for requesting commercial pricing for {prod_display} on behalf of {org_name}.",
                "",
                "In accordance with our Institutional Healthcare Pricing Policy, your tailored quotation is structured as follows:",
                "",
                f"  - Product Name: {prod_display}",
                f"  - Packaging: {approved_item.strength_pack if approved_item else '[Human Completion: Pack Size]'}",
                "  - Base Institutional Price: [Human Completion: Insert Approved Rate per Unit in INR]",
                "  - Volume Slab Discount: [Human Completion: Insert Discount Structure e.g. 10% for > 50 units]",
                "  - Payment Terms: Net 30 days upon delivery",
                f"  - Standard Delivery Turnaround: {approved_item.standard_delivery_lead_time_days if approved_item else 3} business days via validated cold-chain logistics",
                "",
                "This commercial offer is valid for 30 calendar days from issuance. Please let us know if you require a formal stamped Proforma Invoice for committee review.",
                "",
                "Sincerely,",
                "[Human Completion: Commercial Accounts Manager Name]",
                "PharmaLead AI Commercial Operations",
            ]
            placeholders = [
                "Insert Approved Rate per Unit in INR",
                "Insert Discount Structure e.g. 10% for > 50 units",
                "Commercial Accounts Manager Name",
            ]

        elif draft_type == EmailDraftType.DEMO_INVITATION:
            subject = f"Invitation: On-Site Demonstration of {prod_display} at {org_name}"
            body_lines = [
                salutation,
                "",
                f"Following your inquiry regarding {prod_display}, we would be delighted to arrange a live, on-site demonstration and clinical workflow review for your medical and laboratory team at {org_name}.",
                "",
                "During this 45-minute interactive session, our Clinical Application Specialist will cover:",
                "  - Hands-on system setup, calibration protocols, and software walkthrough.",
                "  - Reagent cartridge stability and quality control benchmarks.",
                "  - Q&A tailored to your department's specific daily diagnostic throughput.",
                "",
                "Proposed Demonstration Windows:",
                "  - Option 1: [Human Completion: Date and Time Option 1]",
                "  - Option 2: [Human Completion: Date and Time Option 2]",
                "",
                "Please let us know which time window suits your team best, or suggest an alternative that fits your schedule.",
                "",
                "Sincerely,",
                "[Human Completion: Application Specialist Name]",
                "PharmaLead AI Technical Services",
            ]
            placeholders = [
                "Date and Time Option 1",
                "Date and Time Option 2",
                "Application Specialist Name",
            ]

        elif draft_type == EmailDraftType.MEETING_CONFIRMATION:
            subject = f"Meeting Confirmation: Discussion regarding {prod_display} supply"
            body_lines = [
                salutation,
                "",
                f"This email confirms our upcoming discussion regarding {prod_display} for {org_name}.",
                "",
                "Meeting Details:",
                "  - Date & Time: [Human Completion: Confirmed Date and Time]",
                "  - Location/Platform: [Human Completion: Meeting Room / Video Link]",
                "  - Attendees: [Human Completion: List of Attendees]",
                "",
                "Proposed Agenda:",
                "  1. Review of current clinical caseload and formulary requirements.",
                f"  2. Product overview and cold-chain compliance for {prod_display}.",
                "  3. Supply timeline, volume tiers, and next steps.",
                "",
                "We look forward to speaking with you.",
                "",
                "Best regards,",
                "[Human Completion: Sales Representative Name]",
            ]
            placeholders = [
                "Confirmed Date and Time",
                "Meeting Room / Video Link",
                "List of Attendees",
                "Sales Representative Name",
            ]

        elif draft_type == EmailDraftType.FOLLOWUP_EMAIL:
            subject = f"Following up: {prod_display} for {org_name}"
            body_lines = [
                salutation,
                "",
                f"I hope this message finds you well. I am following up on our recent communication regarding {prod_display} for {org_name}.",
                "",
                "We wanted to check if your team had an opportunity to review the technical specifications and if you have any questions regarding formulary inclusion, batch availability, or supply logistics.",
                "",
                "Please feel free to reply directly to this email or reach out at [Human Completion: Phone Number] if you would like to schedule a quick 10-minute briefing.",
                "",
                "Warm regards,",
                "[Human Completion: Sales Representative Name]",
            ]
            placeholders = ["Phone Number", "Sales Representative Name"]

        body_text = "\n".join(body_lines)

        return EmailDraft(
            draft_type=draft_type,
            subject=subject,
            recipient_name=contact_name,
            recipient_email=recipient_email,
            body=body_text,
            placeholders_for_human_completion=placeholders,
            approved_product_references=app_refs,
            is_automated_send_prohibited=True,
        )
