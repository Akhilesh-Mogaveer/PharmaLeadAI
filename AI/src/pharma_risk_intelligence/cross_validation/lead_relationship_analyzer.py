"""Cross-lead relationship and affiliation analyzer.

Identifies shared entities, overlapping contact coordinates, and hospital branch hierarchies
without automatically merging distinct legal personas.
"""

from __future__ import annotations
import uuid
from typing import Dict, List, Any, Optional
from .cross_validation_schema import (
    CrossRecordInconsistency,
    InconsistencyCategory,
)


class LeadRelationshipAnalyzer:
    """Analyzes inter-lead entity relationships across commercial database submissions."""

    def __init__(self) -> None:
        pass

    def analyze_cross_lead_conflicts(
        self,
        current_lead: Dict[str, Any],
        other_leads: List[Dict[str, Any]],
    ) -> List[CrossRecordInconsistency]:
        """Detect identity conflicts where unrelated organizations share exclusive identifiers."""
        conflicts: List[CrossRecordInconsistency] = []
        c_id = current_lead.get("lead_id", "CurrentLead")
        c_org = str(current_lead.get("organization_name", "")).strip().lower()
        c_phone = str(current_lead.get("phone", "")).strip().lower()
        c_email = str(current_lead.get("email", "")).strip().lower()
        c_reg = str(current_lead.get("registration_id", "")).strip().upper()

        for o in other_leads:
            o_id = o.get("lead_id", "OtherLead")
            if o_id == c_id:
                continue

            o_org = str(o.get("organization_name", "")).strip().lower()
            o_phone = str(o.get("phone", "")).strip().lower()
            o_email = str(o.get("email", "")).strip().lower()
            o_reg = str(o.get("registration_id", "")).strip().upper()

            # Are they obviously the same parent brand?
            is_branch = False
            if c_org and o_org:
                c_stem = c_org.split()[0]
                o_stem = o_org.split()[0]
                if c_stem == o_stem and len(c_stem) > 3:
                    is_branch = True

            # Conflicting Registration ID sharing across distinct organizations
            if c_reg and o_reg and c_reg == o_reg and not is_branch and c_org != o_org:
                conflicts.append(
                    CrossRecordInconsistency(
                        inconsistency_id=f"INC-{uuid.uuid4().hex[:8]}",
                        category=InconsistencyCategory.REGISTRATION_CONFLICT,
                        severity="HIGH",
                        field_name="registration_id",
                        source_a_ref=c_id,
                        value_a=f"{current_lead.get('organization_name')} ({c_reg})",
                        source_b_ref=o_id,
                        value_b=f"{o.get('organization_name')} ({o_reg})",
                        confidence=0.94,
                        neutral_description=(
                            f"Identical registration identifier ({c_reg}) claimed by two distinct commercial entities: "
                            f"'{current_lead.get('organization_name')}' and '{o.get('organization_name')}'."
                        ),
                    )
                )

            # Shared Contact Phone across distinct non-branch entities
            if c_phone and o_phone and c_phone == o_phone and not is_branch and c_org != o_org:
                conflicts.append(
                    CrossRecordInconsistency(
                        inconsistency_id=f"INC-{uuid.uuid4().hex[:8]}",
                        category=InconsistencyCategory.CONTACT_AFFILIATION_CONFLICT,
                        severity="MEDIUM",
                        field_name="phone",
                        source_a_ref=c_id,
                        value_a=f"{current_lead.get('organization_name')} ({c_phone})",
                        source_b_ref=o_id,
                        value_b=f"{o.get('organization_name')} ({o_phone})",
                        confidence=0.88,
                        neutral_description=(
                            f"Single telephone number ({c_phone}) shared by distinct entities: "
                            f"'{current_lead.get('organization_name')}' and '{o.get('organization_name')}'."
                        ),
                    )
                )

        return conflicts
