"""Document consistency validator comparing multi-document extracted fields.

Identifies discrepancies across invoices, onboarding forms, and business card scans
while preserving raw extracted values and extraction confidence metadata.
"""

from __future__ import annotations
import uuid
from typing import Dict, List, Any, Optional
from .cross_validation_schema import (
    CrossRecordInconsistency,
    InconsistencyCategory,
)


class DocumentConsistencyChecker:
    """Compares extracted structured values across multiple submitted documents."""

    def __init__(self) -> None:
        pass

    def compare_documents(
        self,
        doc_a_id: str,
        doc_a_extractions: Dict[str, Any],
        doc_b_id: str,
        doc_b_extractions: Dict[str, Any],
    ) -> List[CrossRecordInconsistency]:
        """Contrast two document extractions for material factual divergence."""
        inconsistencies: List[CrossRecordInconsistency] = []

        # 1. Organization Name
        name_a = str(doc_a_extractions.get("organization_name", "")).strip()
        name_b = str(doc_b_extractions.get("organization_name", "")).strip()
        if name_a and name_b:
            if name_a.lower() != name_b.lower() and not (name_a.lower() in name_b.lower() or name_b.lower() in name_a.lower()):
                inconsistencies.append(
                    CrossRecordInconsistency(
                        inconsistency_id=f"INC-{uuid.uuid4().hex[:8]}",
                        category=InconsistencyCategory.NAME_MISMATCH,
                        severity="HIGH",
                        field_name="organization_name",
                        source_a_ref=doc_a_id,
                        value_a=name_a,
                        source_b_ref=doc_b_id,
                        value_b=name_b,
                        confidence=0.92,
                        neutral_description=(
                            f"Organization name mismatch: Document '{doc_a_id}' lists '{name_a}' "
                            f"whereas Document '{doc_b_id}' lists '{name_b}'."
                        ),
                    )
                )

        # 2. Registration ID
        reg_a = str(doc_a_extractions.get("registration_id", "")).strip().upper()
        reg_b = str(doc_b_extractions.get("registration_id", "")).strip().upper()
        if reg_a and reg_b and reg_a != reg_b:
            inconsistencies.append(
                CrossRecordInconsistency(
                    inconsistency_id=f"INC-{uuid.uuid4().hex[:8]}",
                    category=InconsistencyCategory.REGISTRATION_CONFLICT,
                    severity="HIGH",
                    field_name="registration_id",
                    source_a_ref=doc_a_id,
                    value_a=reg_a,
                    source_b_ref=doc_b_id,
                    value_b=reg_b,
                    confidence=0.95,
                    neutral_description=(
                        f"Registration identifier conflict: Document '{doc_a_id}' contains registration '{reg_a}' "
                        f"whereas Document '{doc_b_id}' contains registration '{reg_b}'."
                    ),
                )
            )

        # 3. City / Operating Address
        city_a = str(doc_a_extractions.get("city", "")).strip().lower()
        city_b = str(doc_b_extractions.get("city", "")).strip().lower()
        if city_a and city_b and city_a != city_b:
            inconsistencies.append(
                CrossRecordInconsistency(
                    inconsistency_id=f"INC-{uuid.uuid4().hex[:8]}",
                    category=InconsistencyCategory.ADDRESS_CONFLICT,
                    severity="MEDIUM",
                    field_name="city",
                    source_a_ref=doc_a_id,
                    value_a=city_a.title(),
                    source_b_ref=doc_b_id,
                    value_b=city_b.title(),
                    confidence=0.88,
                    neutral_description=(
                        f"Operating city discrepancy: Document '{doc_a_id}' specifies '{city_a.title()}' "
                        f"while Document '{doc_b_id}' specifies '{city_b.title()}'."
                    ),
                )
            )

        # 4. Requested Quantity / Requirement Contradictions
        q_a = doc_a_extractions.get("requested_quantity")
        q_b = doc_b_extractions.get("requested_quantity")
        if q_a is not None and q_b is not None:
            try:
                val_qa = int(q_a)
                val_qb = int(q_b)
                # Flag if order quantity differs by more than 2x without explanation
                if max(val_qa, val_qb) > 2 * min(val_qa, val_qb) and abs(val_qa - val_qb) >= 500:
                    inconsistencies.append(
                        CrossRecordInconsistency(
                            inconsistency_id=f"INC-{uuid.uuid4().hex[:8]}",
                            category=InconsistencyCategory.REQUIREMENT_CONTRADICTION,
                            severity="MEDIUM",
                            field_name="requested_quantity",
                            source_a_ref=doc_a_id,
                            value_a=val_qa,
                            source_b_ref=doc_b_id,
                            value_b=val_qb,
                            confidence=0.85,
                            neutral_description=(
                                f"Procurement quantity conflict: Document '{doc_a_id}' specifies {val_qa:,} units "
                                f"while Document '{doc_b_id}' specifies {val_qb:,} units."
                            ),
                        )
                    )
            except Exception:
                pass

        return inconsistencies
