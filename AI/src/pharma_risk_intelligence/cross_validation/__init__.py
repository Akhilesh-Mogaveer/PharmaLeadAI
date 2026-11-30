"""Cross-document and cross-lead inconsistency detection package exports."""

from .cross_validation_schema import (
    InconsistencyCategory,
    CrossRecordInconsistency,
    CrossValidationReport,
)
from .document_consistency import DocumentConsistencyChecker
from .lead_relationship_analyzer import LeadRelationshipAnalyzer
from .entity_relationship_detector import (
    EntityRelationshipType,
    EntityRelationshipResult,
    EntityRelationshipDetector,
)
from .inconsistency_report import InconsistencyReportBuilder

__all__ = [
    "InconsistencyCategory",
    "CrossRecordInconsistency",
    "CrossValidationReport",
    "DocumentConsistencyChecker",
    "LeadRelationshipAnalyzer",
    "EntityRelationshipType",
    "EntityRelationshipResult",
    "EntityRelationshipDetector",
    "InconsistencyReportBuilder",
]
