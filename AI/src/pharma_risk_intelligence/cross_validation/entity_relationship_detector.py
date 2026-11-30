"""Relationship classification between pharmaceutical leads and commercial entities.

Categorizes observed linkages into standalone facilities, verified branch networks,
authorized distributors, or identity conflicts without automated record merger.
"""

from __future__ import annotations
from typing import Dict, List, Any, Optional
from pydantic import BaseModel


class EntityRelationshipType(str):
    STANDALONE_FACILITY = "standalone_facility"
    HOSPITAL_BRANCH_NETWORK = "hospital_branch_network"
    DISTRIBUTOR_REPRESENTATIVE = "distributor_representative"
    IDENTITY_CONFLICT = "identity_conflict"


class EntityRelationshipResult(BaseModel):
    """Categorized relationship assessment between two lead records."""
    lead_a_id: str
    lead_b_id: str
    relationship_type: str
    confidence: float
    justification: str
    action_guidance: str


class EntityRelationshipDetector:
    """Classifies entity relationships while preserving independent records."""

    def __init__(self) -> None:
        pass

    def detect_relationship(
        self,
        lead_a: Dict[str, Any],
        lead_b: Dict[str, Any],
    ) -> EntityRelationshipResult:
        """Classify relationship between two lead submissions."""
        org_a = str(lead_a.get("organization_name", "")).strip().lower()
        org_b = str(lead_b.get("organization_name", "")).strip().lower()
        id_a = str(lead_a.get("lead_id", "LeadA"))
        id_b = str(lead_b.get("lead_id", "LeadB"))

        # Check for hospital branch network
        shared_brand = False
        if org_a and org_b:
            stems_a = org_a.split()
            stems_b = org_b.split()
            if stems_a[0] == stems_b[0] and len(stems_a[0]) > 3:
                shared_brand = True

        if shared_brand:
            return EntityRelationshipResult(
                lead_a_id=id_a,
                lead_b_id=id_b,
                relationship_type=EntityRelationshipType.HOSPITAL_BRANCH_NETWORK,
                confidence=0.90,
                justification=f"Both entities share brand identity ('{org_a.split()[0].title()}'), indicating regional hospital branches.",
                action_guidance="Maintain separate branch records under unified parent healthcare system.",
            )

        # Check if distributor representing hospital
        is_distrib_a = "distributor" in str(lead_a.get("organization_type", "")).lower() or "pharma" in org_a
        is_distrib_b = "distributor" in str(lead_b.get("organization_type", "")).lower() or "pharma" in org_b

        if (is_distrib_a or is_distrib_b) and (lead_a.get("phone") == lead_b.get("phone")):
            return EntityRelationshipResult(
                lead_a_id=id_a,
                lead_b_id=id_b,
                relationship_type=EntityRelationshipType.DISTRIBUTOR_REPRESENTATIVE,
                confidence=0.82,
                justification="Distributor contact coordinates utilized for hospital procurement requisition.",
                action_guidance="Verify authorized channel partner authorization letter.",
            )

        # Identity Conflict
        reg_a = lead_a.get("registration_id")
        reg_b = lead_b.get("registration_id")
        if reg_a and reg_b and reg_a == reg_b and not shared_brand:
            return EntityRelationshipResult(
                lead_a_id=id_a,
                lead_b_id=id_b,
                relationship_type=EntityRelationshipType.IDENTITY_CONFLICT,
                confidence=0.92,
                justification="Conflicting commercial registration identifier shared across distinct non-affiliated entities.",
                action_guidance="Escalate for corporate registration verification prior to credit onboarding.",
            )

        return EntityRelationshipResult(
            lead_a_id=id_a,
            lead_b_id=id_b,
            relationship_type=EntityRelationshipType.STANDALONE_FACILITY,
            confidence=0.85,
            justification="No material overlap or parent-child hierarchy detected.",
            action_guidance="Evaluate independently as standalone commercial account.",
        )
