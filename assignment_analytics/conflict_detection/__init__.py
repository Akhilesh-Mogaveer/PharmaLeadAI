"""Fairness and conflict detection package for PharmaLeadAI Member 4."""

from .conflict_detector import (
    ConflictDetector,
    ConflictRecord,
    compute_fairness_metrics,
)

__all__ = [
    "ConflictDetector",
    "ConflictRecord",
    "compute_fairness_metrics",
]
