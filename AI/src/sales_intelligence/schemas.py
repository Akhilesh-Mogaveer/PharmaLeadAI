"""Pydantic schemas for AI Sales Intelligence, lead summarization, and grounded assistance.

Defines data contracts for executive lead summaries, meeting briefs,
follow-up recommendations, email draft generation, and grounded Q&A responses.
"""

from __future__ import annotations
from enum import Enum
from typing import Dict, List, Optional, Any
from pydantic import BaseModel, Field


class EmailDraftType(str, Enum):
    """Supported commercial sales email draft types."""
    INITIAL_INQUIRY_RESPONSE = "initial_inquiry_response"
    PRODUCT_INFO_RESPONSE = "product_info_response"
    MEETING_CONFIRMATION = "meeting_confirmation"
    FOLLOWUP_EMAIL = "followup_email"
    DEMO_INVITATION = "demo_invitation"
    PRICING_INQUIRY_RESPONSE = "pricing_inquiry_response"


class ProductCatalogItem(BaseModel):
    """Approved pharmaceutical product information schema."""
    sku_code: str
    product_name: str
    therapeutic_area: str
    dosage_form: str
    strength_pack: str
    approved_indications: List[str]
    regulatory_status: str
    storage_condition: str
    is_active: bool = True
    standard_delivery_lead_time_days: int = 5
    contraindications: Optional[str] = None
    notes: Optional[str] = None


class LeadSummary(BaseModel):
    """Consolidated executive lead intelligence summary."""
    lead_id: str
    organization_overview: str
    contact_information: str
    product_interest: List[str] = Field(default_factory=list)
    purchase_requirements: List[str] = Field(default_factory=list)
    commercial_priority_category: str
    commercial_qualification_score: float = Field(ge=0.0, le=100.0)
    verification_trust_category: str
    verification_trust_score: float = Field(ge=0.0, le=100.0)
    missing_information: List[str] = Field(default_factory=list)
    key_evidence_snippets: List[str] = Field(default_factory=list)
    recommended_next_action: str
    generated_at: str


class MeetingPreparationBrief(BaseModel):
    """Sales representative briefing dossier prior to customer interactions."""
    lead_id: str
    account_background: str
    customer_requirements_summary: str
    product_focus: List[str] = Field(default_factory=list)
    previous_interactions: List[str] = Field(default_factory=list)
    qualification_and_trust_assessment: str
    key_discovery_questions: List[str] = Field(default_factory=list)
    information_still_required: List[str] = Field(default_factory=list)
    suggested_agenda_and_discussion_points: List[str] = Field(default_factory=list)


class FollowupRecommendation(BaseModel):
    """Targeted sales follow-up recommendation with explicit rationale."""
    recommendation_id: str
    action_type: str  # e.g., "Schedule Product Demo", "Clarify Missing Contact", "Send Quotation"
    priority: str  # "Immediate", "High", "Medium", "Low"
    recommended_action: str
    rationale: str
    suggested_channel: str  # "Email", "Phone Call", "Field Sales Visit", "Escalation"
    due_timeline: str


class EmailDraft(BaseModel):
    """AI-generated sales email draft strictly requiring human sign-off."""
    draft_type: EmailDraftType
    subject: str
    recipient_name: str
    recipient_email: Optional[str] = None
    body: str
    placeholders_for_human_completion: List[str] = Field(default_factory=list)
    approved_product_references: List[str] = Field(default_factory=list)
    is_automated_send_prohibited: bool = True  # Safety invariant: strictly drafts only


class GroundedAnswer(BaseModel):
    """Retrieval-grounded response from approved product and company knowledge."""
    question: str
    answer: str
    source_references: List[str] = Field(default_factory=list)
    retrieved_facts: List[str] = Field(default_factory=list)
    suggested_actions: List[str] = Field(default_factory=list)
    is_information_available: bool = True
