"""Cross-record organizational identity consistency analysis.

Detects conflicting entity names, address discrepancies across submissions, and
unrelated commercial entities sharing identical contact endpoints.
"""

from __future__ import annotations
from typing import Dict, List, Any, Optional, Set
from .organization_risk_schema import (
    OrganizationRiskSignal,
    OrganizationRiskSignalType,
    EvidenceStatus,
)


class OrganizationConsistencyChecker:
    """Analyzes organizational records for cross-document identity conflicts and contact sharing."""

    def __init__(self) -> None:
        pass

    def check_name_and_address_consistency(
        self,
        primary_record: Dict[str, Any],
        supporting_records: List[Dict[str, Any]],
    ) -> List[OrganizationRiskSignal]:
        """Detect direct contradictions in organizational names and physical locations across documents."""
        signals: List[OrganizationRiskSignal] = []
        p_name = str(primary_record.get("organization_name", "")).strip().lower()
        p_addr = str(primary_record.get("address", "")).strip().lower()
        lead_id = str(primary_record.get("lead_id", "Unknown"))

        for idx, doc in enumerate(supporting_records):
            doc_id = doc.get("document_id", f"SupportingDoc_{idx+1}")
            s_name = str(doc.get("organization_name", "")).strip().lower()
            s_addr = str(doc.get("address", "")).strip().lower()

            # Name check
            if s_name and p_name:
                # Check for significant mismatch (excluding simple token containment)
                tokens_p = set(p_name.split())
                tokens_s = set(s_name.split())
                jaccard = len(tokens_p & tokens_s) / max(1, len(tokens_p | tokens_s))
                if jaccard < 0.25 and not (p_name in s_name or s_name in p_name):
                    signals.append(
                        OrganizationRiskSignal(
                            signal_type=OrganizationRiskSignalType.INCONSISTENT_IDENTITY,
                            severity="HIGH",
                            evidence_status=EvidenceStatus.CONTRADICTORY,
                            description=(
                                f"Organization name in primary lead ('{primary_record.get('organization_name')}') "
                                f"differs materially from name in supporting document {doc_id} ('{doc.get('organization_name')}')."
                            ),
                            evidence_source=f"CrossCheck:{lead_id}vs{doc_id}",
                            confidence=0.92,
                            contradictory_values={
                                "primary_name": primary_record.get("organization_name"),
                                "document_name": doc.get("organization_name"),
                            },
                        )
                    )

            # Address check (different cities/states)
            if s_addr and p_addr:
                p_city = primary_record.get("city", "").lower()
                s_city = doc.get("city", "").lower()
                if p_city and s_city and p_city != s_city and p_city not in s_addr and s_city not in p_addr:
                    signals.append(
                        OrganizationRiskSignal(
                            signal_type=OrganizationRiskSignalType.CONFLICTING_ADDRESS,
                            severity="MEDIUM",
                            evidence_status=EvidenceStatus.CONTRADICTORY,
                            description=(
                                f"Physical location conflict: primary record lists city '{p_city.title()}' "
                                f"while document {doc_id} lists city '{s_city.title()}'."
                            ),
                            evidence_source=f"CrossCheck:{lead_id}vs{doc_id}",
                            confidence=0.88,
                            contradictory_values={
                                "primary_city": p_city,
                                "document_city": s_city,
                            },
                        )
                    )

        return signals

    def check_shared_contact_across_unrelated_entities(
        self,
        current_org_name: str,
        current_contact_point: str,  # Phone or email
        historical_leads: List[Dict[str, Any]],
        contact_type: str = "phone",
    ) -> List[OrganizationRiskSignal]:
        """Detect when a single phone number or email is utilized by multiple distinct healthcare facilities."""
        signals: List[OrganizationRiskSignal] = []
        c_point = current_contact_point.strip().lower()
        c_org = current_org_name.strip().lower()

        distinct_entities: Set[str] = set()
        for h in historical_leads:
            h_point = str(h.get(contact_type, "")).strip().lower()
            h_org = str(h.get("organization_name", "")).strip().lower()
            if h_point == c_point and h_org and h_org != c_org:
                # Exclude obvious subsidiary/parent relationships (e.g. Apollo Mumbai vs Apollo Chennai)
                c_stem = c_org.split()[0]
                h_stem = h_org.split()[0]
                if c_stem != h_stem and c_stem not in h_org and h_stem not in c_org:
                    distinct_entities.add(h.get("organization_name", "Unknown"))

        if len(distinct_entities) >= 1:
            signals.append(
                OrganizationRiskSignal(
                    signal_type=OrganizationRiskSignalType.SHARED_CONTACT_CROSS_ORG,
                    severity="HIGH",
                    evidence_status=EvidenceStatus.CONTRADICTORY,
                    description=(
                        f"Contact {contact_type} '{current_contact_point}' is shared across multiple unrelated commercial entities: "
                        f"{', '.join(list(distinct_entities)[:3])}."
                    ),
                    evidence_source="HistoricalCRMRepository",
                    confidence=0.91,
                    contradictory_values={
                        "contact_point": current_contact_point,
                        "unrelated_organizations": list(distinct_entities),
                    },
                )
            )

        return signals
