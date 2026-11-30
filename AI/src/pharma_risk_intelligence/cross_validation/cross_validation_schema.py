"""Data schemas for cross-document and cross-lead inconsistency detection.

Tracks multi-source provenance, conflicting field values, and document-level discrepancies
without prematurely merging distinct commercial entities.
"""

from __future__ import annotations
import enum
from typing import Dict, List, Any, Optional
from pydantic import BaseModel, Field
from ..organization.organization_risk_schema import RiskLevel


class InconsistencyCategory(str, enum.Enum):
    """Categorization of cross-record conflicts."""
    NAME_MISMATCH = "name_mismatch"
    REGISTRATION_CONFLICT = "registration_conflict"
    ADDRESS_CONFLICT = "address_conflict"
    CONTACT_AFFILIATION_CONFLICT = "contact_affiliation_conflict"
    REQUIREMENT_CONTRADICTION = "requirement_contradiction"
    DOCUMENT_DATA_DISCREPANCY = "document_data_discrepancy"


class CrossRecordInconsistency(BaseModel):
    """A specific factual contradiction between two or more documents or lead submissions."""
    inconsistency_id: str
    category: InconsistencyCategory
    severity: str  # "LOW", "MEDIUM", "HIGH"
    field_name: str
    source_a_ref: str
    value_a: Any
    source_b_ref: str
    value_b: Any
    confidence: float = Field(ge=0.0, le=1.0)
    neutral_description: str


class CrossValidationReport(BaseModel):
    """Consolidated cross-record audit report across documents and lead submissions."""
    lead_id: str
    evaluated_sources_count: int
    inconsistencies: List[CrossRecordInconsistency] = Field(default_factory=list)
    has_critical_conflicts: bool = False
    inconsistency_risk_level: RiskLevel
    preservation_notice: str = (
        "Preserved separate source entity identities. Entities with overlapping attributes "
        "have not been merged automatically to prevent inadvertent data corruption."
    )
    neutral_audit_summary: str
