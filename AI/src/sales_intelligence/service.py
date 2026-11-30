"""AI Sales Intelligence Service orchestrator.

Coordinates executive lead summarization, meeting discovery preparation,
follow-up action recommendations, email draft authoring, and grounded Q&A assistance.
"""

from __future__ import annotations
from typing import Optional, List, Dict, Any

from ..lead_intelligence.schemas import LeadRecord
from ..lead_qualification.schemas import LeadQualificationResult
from ..lead_verification.schemas import LeadVerificationResult
from ..inquiry_intelligence.schemas import InquiryAnalysisResult
from .schemas import (
    LeadSummary,
    MeetingPreparationBrief,
    FollowupRecommendation,
    EmailDraft,
    EmailDraftType,
    GroundedAnswer,
)
from .product_knowledge_base import ProductKnowledgeBase
from .lead_summarizer import LeadSummarizer
from .meeting_preparation import MeetingPreparationAssistant
from .followup_recommender import FollowupRecommender
from .email_draft_generator import EmailDraftGenerator
from .sales_assistant import GroundedSalesAssistant


class SalesIntelligenceService:
    """Unified service for AI-assisted commercial pharmaceutical sales operations."""

    def __init__(self, kb: Optional[ProductKnowledgeBase] = None) -> None:
        self.kb = kb or ProductKnowledgeBase()
        self.summarizer = LeadSummarizer()
        self.meeting_assistant = MeetingPreparationAssistant()
        self.recommender = FollowupRecommender()
        self.email_generator = EmailDraftGenerator(kb=self.kb)
        self.sales_assistant = GroundedSalesAssistant(kb=self.kb)

    def generate_lead_summary(
        self,
        lead: LeadRecord,
        qualification_result: Optional[LeadQualificationResult] = None,
        verification_result: Optional[LeadVerificationResult] = None,
        inquiry_analysis: Optional[InquiryAnalysisResult] = None,
    ) -> LeadSummary:
        """Create an executive lead dossier."""
        return self.summarizer.summarize_lead(
            lead=lead,
            qualification_result=qualification_result,
            verification_result=verification_result,
            inquiry_analysis=inquiry_analysis,
        )

    def prepare_meeting_brief(
        self,
        lead: LeadRecord,
        qualification_result: Optional[LeadQualificationResult] = None,
        verification_result: Optional[LeadVerificationResult] = None,
        inquiry_analysis: Optional[InquiryAnalysisResult] = None,
        recorded_interactions: Optional[List[str]] = None,
    ) -> MeetingPreparationBrief:
        """Create a pre-meeting discovery preparation brief."""
        return self.meeting_assistant.prepare_meeting_brief(
            lead=lead,
            qualification_result=qualification_result,
            verification_result=verification_result,
            inquiry_analysis=inquiry_analysis,
            recorded_interactions=recorded_interactions,
        )

    def get_followup_recommendations(
        self,
        lead: LeadRecord,
        qualification_result: Optional[LeadQualificationResult] = None,
        verification_result: Optional[LeadVerificationResult] = None,
        inquiry_analysis: Optional[InquiryAnalysisResult] = None,
    ) -> List[FollowupRecommendation]:
        """Obtain prioritized follow-up next actions."""
        return self.recommender.recommend_actions(
            lead=lead,
            qualification_result=qualification_result,
            verification_result=verification_result,
            inquiry_analysis=inquiry_analysis,
        )

    def generate_email_draft(
        self,
        draft_type: EmailDraftType,
        lead: LeadRecord,
        inquiry_analysis: Optional[InquiryAnalysisResult] = None,
        product_name: Optional[str] = None,
    ) -> EmailDraft:
        """Author a human-supervised sales email draft."""
        return self.email_generator.generate_draft(
            draft_type=draft_type,
            lead=lead,
            inquiry_analysis=inquiry_analysis,
            product_name=product_name,
        )

    def answer_grounded_query(
        self,
        question: str,
        lead: Optional[LeadRecord] = None,
        inquiry_analysis: Optional[InquiryAnalysisResult] = None,
        interaction_history: Optional[List[str]] = None,
    ) -> GroundedAnswer:
        """Perform retrieval-augmented Q&A backed by approved knowledge."""
        return self.sales_assistant.answer_question(
            question=question,
            lead=lead,
            inquiry_analysis=inquiry_analysis,
            interaction_history=interaction_history,
        )
