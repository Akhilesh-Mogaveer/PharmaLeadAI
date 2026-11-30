"""Data contracts for human compliance review cases and investigation dossiers.

Enforces human decision authority and strictly prohibits automated lead rejection
based solely on algorithmic risk scores.
"""

from __future__ import annotations
import enum
import datetime
from typing import Dict, List, Any, Optional
from pydantic import BaseModel, Field
from ..assessment.risk_assessment_schema import ReviewPriority


class ReviewOutcome(str, enum.Enum):
    """Formal outcome categories for human-adjudicated review cases."""
    PENDING_REVIEW = "pending_review"
    VERIFIED_LEGITIMATE = "verified_legitimate"
    ADDITIONAL_INFO_REQUESTED = "additional_info_requested"
    UNRESOLVED_INCONSISTENCY = "unresolved_inconsistency"
    ESCALATED_FOR_REVIEW = "escalated_for_review"
    REJECTED_BY_POLICY = "rejected_by_policy"  # Rejection based on explicit business rules, not AI alone


class ReviewCase(BaseModel):
    """Comprehensive compliance investigation dossier requiring human sign-off."""
    case_id: str
    lead_id: str
    organization_name: str
    created_at: str = Field(
        default_factory=lambda: datetime.datetime.now(datetime.timezone.utc).isoformat()
    )
    priority: ReviewPriority
    outcome: ReviewOutcome = ReviewOutcome.PENDING_REVIEW

    # Invariant: Human decision authority
    automated_rejection_prohibited: bool = True
    assigned_reviewer: Optional[str] = None

    # Structured Investigation Context
    trigger_reasons: List[str] = Field(default_factory=list)
    evidence_to_examine: List[str] = Field(default_factory=list)
    conflicting_information: List[str] = Field(default_factory=list)
    missing_documentation: List[str] = Field(default_factory=list)
    clarification_questions: List[str] = Field(default_factory=list)
    recommended_verification_steps: List[str] = Field(default_factory=list)

    # Human Reviewer Adjudication
    reviewer_notes: Optional[str] = None
    adjudication_timestamp: Optional[str] = None
    applied_policy_references: List[str] = Field(default_factory=list)
