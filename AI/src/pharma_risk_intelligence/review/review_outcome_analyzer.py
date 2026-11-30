"""Adjudication and analytical tracking of human review outcomes.

Tracks review resolutions, reviewer notes, and enforces mandatory compliance policy
references whenever an account is rejected by human reviewers.
"""

from __future__ import annotations
import datetime
from typing import Dict, List, Any, Optional
from collections import Counter
from pydantic import BaseModel, Field
from .review_case_schema import ReviewCase, ReviewOutcome


class ReviewOutcomeSummary(BaseModel):
    """Aggregate statistics over adjudicated investigation cases."""
    total_cases: int
    pending_count: int
    verified_legitimate_count: int
    additional_info_requested_count: int
    unresolved_inconsistency_count: int
    escalated_count: int
    rejected_by_policy_count: int
    resolution_rate: float
    outcome_breakdown: Dict[str, int]


class ReviewOutcomeAnalyzer:
    """Manages adjudication records and monitors resolution distributions."""

    def __init__(self) -> None:
        self._cases: List[ReviewCase] = []

    def adjudicate_case(
        self,
        case: ReviewCase,
        outcome: ReviewOutcome,
        reviewer_name: str,
        reviewer_notes: str,
        applied_policy_references: Optional[List[str]] = None,
    ) -> ReviewCase:
        """Adjudicate an investigation case with mandatory reviewer accountability."""
        # Policy rejection guard: Ensure explicit business/compliance rules are cited
        if outcome == ReviewOutcome.REJECTED_BY_POLICY and not applied_policy_references:
            raise ValueError(
                "Policy rejection prohibited without citing independently established regulatory "
                "or commercial business rules (e.g. 'Standard Operating Procedure Section 4.2 - Lack of State Drug License'). "
                "Rejection cannot be justified based on AI risk score alone."
            )

        case.outcome = outcome
        case.assigned_reviewer = reviewer_name
        case.reviewer_notes = reviewer_notes
        case.applied_policy_references = applied_policy_references or []
        case.adjudication_timestamp = datetime.datetime.now(datetime.timezone.utc).isoformat()

        self._cases.append(case)
        return case

    def generate_summary(self, cases: Optional[List[ReviewCase]] = None) -> ReviewOutcomeSummary:
        """Compute aggregated investigation metrics across resolved cases."""
        active_cases = cases if cases is not None else self._cases
        total = len(active_cases)
        if total == 0:
            return ReviewOutcomeSummary(
                total_cases=0,
                pending_count=0,
                verified_legitimate_count=0,
                additional_info_requested_count=0,
                unresolved_inconsistency_count=0,
                escalated_count=0,
                rejected_by_policy_count=0,
                resolution_rate=0.0,
                outcome_breakdown={},
            )

        counts = Counter(c.outcome.value for c in active_cases)
        resolved = total - counts.get(ReviewOutcome.PENDING_REVIEW.value, 0)
        res_rate = round(resolved / total, 4)

        return ReviewOutcomeSummary(
            total_cases=total,
            pending_count=counts.get(ReviewOutcome.PENDING_REVIEW.value, 0),
            verified_legitimate_count=counts.get(ReviewOutcome.VERIFIED_LEGITIMATE.value, 0),
            additional_info_requested_count=counts.get(ReviewOutcome.ADDITIONAL_INFO_REQUESTED.value, 0),
            unresolved_inconsistency_count=counts.get(ReviewOutcome.UNRESOLVED_INCONSISTENCY.value, 0),
            escalated_count=counts.get(ReviewOutcome.ESCALATED_FOR_REVIEW.value, 0),
            rejected_by_policy_count=counts.get(ReviewOutcome.REJECTED_BY_POLICY.value, 0),
            resolution_rate=res_rate,
            outcome_breakdown=dict(counts),
        )
