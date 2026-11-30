"""Sales Intelligence package.

Exposes modules for executive lead summarization, meeting discovery preparation,
follow-up action recommendations, email draft authoring, and grounded Q&A assistance.
"""

from .schemas import (
    EmailDraftType,
    ProductCatalogItem,
    LeadSummary,
    MeetingPreparationBrief,
    FollowupRecommendation,
    EmailDraft,
    GroundedAnswer,
)
from .service import SalesIntelligenceService
from .product_knowledge_base import ProductKnowledgeBase, APPROVED_CATALOG, COMPANY_FACTS
from .lead_summarizer import LeadSummarizer
from .meeting_preparation import MeetingPreparationAssistant
from .followup_recommender import FollowupRecommender
from .email_draft_generator import EmailDraftGenerator
from .sales_assistant import GroundedSalesAssistant

__all__ = [
    "EmailDraftType",
    "ProductCatalogItem",
    "LeadSummary",
    "MeetingPreparationBrief",
    "FollowupRecommendation",
    "EmailDraft",
    "GroundedAnswer",
    "SalesIntelligenceService",
    "ProductKnowledgeBase",
    "APPROVED_CATALOG",
    "COMPANY_FACTS",
    "LeadSummarizer",
    "MeetingPreparationAssistant",
    "FollowupRecommender",
    "EmailDraftGenerator",
    "GroundedSalesAssistant",
]
