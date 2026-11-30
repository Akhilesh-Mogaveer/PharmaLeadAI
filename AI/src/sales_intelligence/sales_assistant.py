"""Grounded Sales Assistant / RAG retrieval system.

Answers representative questions about approved products, customer requirements,
lead context, and commercial follow-ups with strict source citations and anti-hallucination guardrails.
"""

from __future__ import annotations
import re
from typing import Optional, List, Dict, Any, Tuple

from ..lead_intelligence.schemas import LeadRecord
from ..inquiry_intelligence.schemas import InquiryAnalysisResult
from .schemas import GroundedAnswer
from .product_knowledge_base import ProductKnowledgeBase, APPROVED_CATALOG, COMPANY_FACTS


class GroundedSalesAssistant:
    """Retrieval-augmented sales assistant strictly bound to approved facts."""

    def __init__(self, kb: Optional[ProductKnowledgeBase] = None) -> None:
        self.kb = kb or ProductKnowledgeBase()

    def answer_question(
        self,
        question: str,
        lead: Optional[LeadRecord] = None,
        inquiry_analysis: Optional[InquiryAnalysisResult] = None,
        interaction_history: Optional[List[str]] = None,
    ) -> GroundedAnswer:
        """Answer representative query with source references and explicit fact attribution."""
        if not question or not question.strip():
            return GroundedAnswer(
                question="",
                answer="No question provided. Please submit a specific inquiry regarding products, lead status, or follow-up actions.",
                source_references=[],
                retrieved_facts=[],
                suggested_actions=[],
                is_information_available=False,
            )

        q_clean = question.strip()
        q_lower = q_clean.lower()

        retrieved_facts: List[str] = []
        source_refs: List[str] = []
        suggested_actions: List[str] = []

        # 1. Search Knowledge Base (Products & Company Facts)
        kb_matches = self.kb.search_knowledge(q_lower)
        for chunk in kb_matches[:3]:
            source_refs.append(chunk["source_id"])
            retrieved_facts.append(f"[{chunk['source_id']}] {chunk['content']}")

        # 2. Check Lead Context
        if lead:
            lead_facts = []
            if any(w in q_lower for w in ["lead", "account", "customer", "hospital", "who", "where", "location", "contact", "email", "phone"]):
                lead_facts.append(
                    f"[Lead Context: {lead.lead_id}] Organization: {lead.organization.canonical_name} "
                    f"({lead.organization.organization_type or 'Healthcare Entity'}) in {lead.organization.city or 'Unknown City'}. "
                    f"Contact: {lead.contact.full_name}. Email: {(lead.email.normalized_email or lead.email.raw_email) if lead.email.is_valid else 'Unverified/Missing'}."
                )
                source_refs.append(f"LeadRecord:{lead.lead_id}")
            retrieved_facts.extend(lead_facts)

        # 3. Check Inquiry Intelligence Requirements
        if inquiry_analysis and any(w in q_lower for w in ["require", "need", "intent", "want", "urgency", "timeline", "quantity"]):
            for idx, req in enumerate(inquiry_analysis.requirements):
                retrieved_facts.append(
                    f"[Inquiry:{inquiry_analysis.inquiry_id}/Req-{idx+1}] Stated Requirement: {req.item_description}. "
                    f"Quantity: {req.quantity or 'Unspecified'}. Urgency: {req.urgency}. "
                    f"Requested Deliverables: {', '.join(req.requested_deliverables) if req.requested_deliverables else 'None'}."
                )
            source_refs.append(f"InquiryAnalysis:{inquiry_analysis.inquiry_id}")

        # 4. Check Interaction History
        if any(w in q_lower for w in ["history", "past", "previous", "earlier", "meeting", "call"]):
            if interaction_history:
                for h in interaction_history:
                    retrieved_facts.append(f"[CRM Interaction History] {h}")
                source_refs.append("CRM:InteractionHistory")
            else:
                retrieved_facts.append("[CRM Interaction History] No prior interaction history found for this account.")
                source_refs.append("CRM:InteractionHistory")

        # 5. Check for Prohibited / Unapproved Queries (Anti-Hallucination Guardrails)
        # e.g., Unapproved medical claims, invented pricing, unauthorized off-label uses
        unapproved_triggers = [
            ("off-label", "Off-label medical recommendations or unapproved therapeutic applications are strictly prohibited."),
            ("cure", "PharmaLead AI does not make definitive curative claims beyond approved clinical trial indications."),
            ("exact discount", "Specific commercial discounts require approval from the Commercial Pricing Committee."),
        ]
        for trig, disclaimer in unapproved_triggers:
            if trig in q_lower:
                return GroundedAnswer(
                    question=q_clean,
                    answer=f"Information Unavailable / Regulatory Restriction: {disclaimer}",
                    source_references=["Compliance:RegulatoryPolicy"],
                    retrieved_facts=[],
                    suggested_actions=["Escalate query to Medical Affairs or the Commercial Pricing Desk."],
                    is_information_available=False,
                )

        # Check if query names an unknown product not in the catalog
        prod_candidates = re.findall(r"\b[A-Z][a-zA-Z0-9]*(?:-[0-9]+)?\b", q_clean)
        common_q_words = {"What", "Who", "Where", "When", "Why", "How", "Can", "Could", "Please", "The", "Is", "Are", "In", "On", "Of", "For"}
        unknown_prods = [
            p for p in prod_candidates
            if p not in common_q_words and not any(p.lower() in item.product_name.lower() or item.sku_code.lower() in p.lower() for item in self.kb.catalog)
        ]
        if unknown_prods and not any(chunk.get("is_product") for chunk in kb_matches):
            return GroundedAnswer(
                question=q_clean,
                answer=(
                    f"Product '{unknown_prods[0]}' is not available in the approved product knowledge base or portfolio catalog. "
                    "In compliance with pharmaceutical compliance standards, unverified claims or estimates are not generated."
                ),
                source_references=[],
                retrieved_facts=[],
                suggested_actions=["Check the product catalog for approved alternatives or contact Medical Affairs."],
                is_information_available=False,
            )

        # 6. Synthesize Grounded Answer
        if not retrieved_facts:
            return GroundedAnswer(
                question=q_clean,
                answer=(
                    f"Information regarding '{q_clean}' is not available in the approved product knowledge base or current lead record. "
                    "In compliance with pharmaceutical compliance standards, unverified claims or estimates are not generated."
                ),
                source_references=[],
                retrieved_facts=[],
                suggested_actions=["Consult official CDSCO prescribing information or contact Medical Affairs."],
                is_information_available=False,
            )

        # Formulate grounded response distinguishing facts from suggestions
        answer_parts: List[str] = [
            "Based on the approved product specifications and current account context:",
            "",
        ]
        for fact in retrieved_facts:
            answer_parts.append(f"• {fact}")

        # Generate contextual next steps / suggestions
        if any(w in q_lower for w in ["price", "cost", "pricing"]):
            suggested_actions.append("Generate a formal Pricing Inquiry Response email draft with [Human Completion] placeholders for unit rates.")
        elif any(w in q_lower for w in ["store", "storage", "temperature", "cold chain"]):
            suggested_actions.append("Confirm cold-chain storage equipment (2-8°C) at receiving hospital pharmacy before shipping.")
        elif any(w in q_lower for w in ["indication", "treat", "approved", "efficacy"]):
            suggested_actions.append("Share approved Product Information Response dossier with the medical committee.")
        else:
            suggested_actions.append("Document customer responses in CRM and schedule next commercial milestone.")

        answer_text = "\n".join(answer_parts)

        return GroundedAnswer(
            question=q_clean,
            answer=answer_text,
            source_references=sorted(list(set(source_refs))),
            retrieved_facts=retrieved_facts,
            suggested_actions=suggested_actions,
            is_information_available=True,
        )
