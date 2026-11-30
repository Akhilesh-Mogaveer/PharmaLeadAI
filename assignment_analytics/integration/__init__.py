"""Integration adapters package for PharmaLeadAI Member 4."""

from .adapters import (
    VALID_OPPORTUNITY_STAGES,
    adapt_lead_payload,
    adapt_opportunity_payload,
    adapt_representative_payload,
    to_frontend_lead,
    to_frontend_representative,
)

__all__ = [
    "VALID_OPPORTUNITY_STAGES",
    "adapt_lead_payload",
    "adapt_opportunity_payload",
    "adapt_representative_payload",
    "to_frontend_lead",
    "to_frontend_representative",
]
