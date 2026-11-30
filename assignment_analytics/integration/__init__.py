"""Integration adapters package for PharmaLeadAI assignment and analytics."""

from .adapters import (
    VALID_OPPORTUNITY_STAGES,
    VALID_TASK_STATUSES,
    adapt_activity_payload,
    adapt_lead_payload,
    adapt_opportunity_payload,
    adapt_representative_payload,
    adapt_task_payload,
    to_frontend_lead,
    to_frontend_representative,
)

__all__ = [
    "VALID_OPPORTUNITY_STAGES",
    "VALID_TASK_STATUSES",
    "adapt_activity_payload",
    "adapt_lead_payload",
    "adapt_opportunity_payload",
    "adapt_representative_payload",
    "adapt_task_payload",
    "to_frontend_lead",
    "to_frontend_representative",
]
