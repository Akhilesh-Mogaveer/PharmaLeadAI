"""Data schemas for suspicious organization intelligence in pharmaceutical procurement.

Enforces clear distinctions between contradictory evidence and missing evidence,
ensures source provenance tracking, and prohibits unsupported fraud claims.
"""

from __future__ import annotations
import enum
from typing import Dict, List, Any, Optional
from pydantic import BaseModel, Field


class EvidenceStatus(str, enum.Enum):
    """Integrity status of organizational evidence."""
    SUPPORTING_VERIFIED = "supporting_verified"
    MISSING_EVIDENCE = "missing_evidence"      # Information not supplied (NOT inherently fraudulent)
    CONTRADICTORY = "contradictory"            # Material factual conflict between submitted sources
    UNVERIFIABLE = "unverifiable"              # Cannot be confirmed without secondary verification


class OrganizationRiskSignalType(str, enum.Enum):
    """Typology of organizational risk and inconsistency signals."""
    INCONSISTENT_IDENTITY = "inconsistent_identity"
    CONFLICTING_ADDRESS = "conflicting_address"
    REGISTRATION_ID_MISMATCH = "registration_id_mismatch"
    SHARED_CONTACT_CROSS_ORG = "shared_contact_cross_org"
    TYPE_REQUIREMENT_MISMATCH = "type_requirement_mismatch"
    UNVERIFIABLE_BUSINESS_CLAIM = "unverifiable_business_claim"
    SUSPICIOUS_COMMUNICATION_DOMAIN = "suspicious_communication_domain"
    MISSING_REGISTRATION_DETAILS = "missing_registration_details"


class RiskLevel(str, enum.Enum):
    """Categorical risk tiers for decision-support routing."""
    LOW = "LOW"
    MODERATE = "MODERATE"
    HIGH = "HIGH"
    INSUFFICIENT_EVIDENCE = "INSUFFICIENT_EVIDENCE"


class OrganizationRiskSignal(BaseModel):
    """An individual identified risk or consistency observation."""
    signal_type: OrganizationRiskSignalType
    severity: str  # "LOW", "MEDIUM", "HIGH"
    evidence_status: EvidenceStatus
    description: str  # Objective, neutral description (no criminal accusations)
    evidence_source: str
    confidence: float = Field(ge=0.0, le=1.0)
    contradictory_values: Optional[Dict[str, Any]] = None


class OrganizationRiskProfile(BaseModel):
    """Consolidated risk profile for an organization under commercial evaluation."""
    lead_id: str
    organization_name: str
    declared_type: str
    risk_level: RiskLevel
    risk_signals: List[OrganizationRiskSignal] = Field(default_factory=list)
    contradiction_count: int = 0
    missing_evidence_count: int = 0
    neutral_summary: str
    recommended_verification_steps: List[str] = Field(default_factory=list)
    disclaimer: str = (
        "Risk indicators are decision-support signals, not proof of fraud, criminal activity "
        "or unlawful intent. Final decisions require appropriate human investigation and verification."
    )
