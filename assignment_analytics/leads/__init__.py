"""Lead management package for PharmaLeadAI Member 4."""

from .lead import (
    VALID_ASSIGNMENT_STATUSES,
    VALID_OUTCOMES,
    VALID_PRIORITIES,
    Lead,
)
from .lead_manager import LeadManager

__all__ = [
    "Lead",
    "LeadManager",
    "VALID_PRIORITIES",
    "VALID_ASSIGNMENT_STATUSES",
    "VALID_OUTCOMES",
]
