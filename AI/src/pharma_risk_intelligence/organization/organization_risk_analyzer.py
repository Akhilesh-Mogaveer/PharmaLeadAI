"""Consolidated analysis and profiling of organizational risk signals.

Aggregates entity extraction, consistency, and conflict checks into an explainable
OrganizationRiskProfile without generating speculative fraud claims.
"""

from __future__ import annotations
from typing import Dict, List, Any, Optional
from .organization_risk_schema import (
    OrganizationRiskProfile,
    OrganizationRiskSignal,
    EvidenceStatus,
    RiskLevel,
)
from .organization_signal_extractor import OrganizationSignalExtractor
from .organization_consistency import OrganizationConsistencyChecker


class OrganizationRiskAnalyzer:
    """Analyzes organizational data streams and produces structured risk profiles."""

    def __init__(
        self,
        extractor: Optional[OrganizationSignalExtractor] = None,
        consistency_checker: Optional[OrganizationConsistencyChecker] = None,
    ) -> None:
        self.extractor = extractor or OrganizationSignalExtractor()
        self.consistency_checker = consistency_checker or OrganizationConsistencyChecker()

    def analyze_organization(
        self,
        lead_id: str,
        organization_name: str,
        organization_type: str,
        email: Optional[str] = None,
        phone: Optional[str] = None,
        registration_id: Optional[str] = None,
        address: Optional[str] = None,
        requested_product: Optional[str] = None,
        requested_quantity: Optional[int] = None,
        supporting_documents: Optional[List[Dict[str, Any]]] = None,
        historical_leads: Optional[List[Dict[str, Any]]] = None,
    ) -> OrganizationRiskProfile:
        """Conduct complete organizational risk and consistency evaluation."""
        signals: List[OrganizationRiskSignal] = []

        # 1. Extract intrinsic signals
        intrinsic_signals = self.extractor.extract_signals(
            organization_name=organization_name,
            organization_type=organization_type,
            email=email,
            phone=phone,
            registration_id=registration_id,
            address=address,
            requested_product=requested_product,
            requested_quantity=requested_quantity,
        )
        signals.extend(intrinsic_signals)

        # 2. Check cross-document consistency
        if supporting_documents:
            primary_rec = {
                "lead_id": lead_id,
                "organization_name": organization_name,
                "address": address or "",
                "city": address.split(",")[-1].strip() if address and "," in address else "",
            }
            doc_signals = self.consistency_checker.check_name_and_address_consistency(
                primary_record=primary_rec,
                supporting_records=supporting_documents,
            )
            signals.extend(doc_signals)

        # 3. Check shared contact information
        if historical_leads:
            if phone:
                p_signals = self.consistency_checker.check_shared_contact_across_unrelated_entities(
                    current_org_name=organization_name,
                    current_contact_point=phone,
                    historical_leads=historical_leads,
                    contact_type="phone",
                )
                signals.extend(p_signals)
            if email and not any(email.endswith(d) for d in ("gmail.com", "yahoo.com", "hotmail.com")):
                e_signals = self.consistency_checker.check_shared_contact_across_unrelated_entities(
                    current_org_name=organization_name,
                    current_contact_point=email,
                    historical_leads=historical_leads,
                    contact_type="email",
                )
                signals.extend(e_signals)

        # 4. Count evidence categories
        contradictions = sum(1 for s in signals if s.evidence_status == EvidenceStatus.CONTRADICTORY)
        missing_count = sum(1 for s in signals if s.evidence_status == EvidenceStatus.MISSING_EVIDENCE)
        high_severity_count = sum(1 for s in signals if s.severity == "HIGH")

        # 5. Determine categorical risk level
        # Check for insufficient evidence
        if not address and not registration_id and not phone:
            risk_level = RiskLevel.INSUFFICIENT_EVIDENCE
            neutral_summary = (
                "Insufficient organizational documentation provided. Core business attributes "
                "(registration ID, physical address, direct phone) are absent."
            )
        elif contradictions >= 2 or high_severity_count >= 2:
            risk_level = RiskLevel.HIGH
            neutral_summary = (
                f"Elevated risk: {contradictions} material contradiction(s) and {high_severity_count} high-severity "
                "consistency signal(s) detected across organizational identity, address, or facility authorization."
            )
        elif contradictions == 1 or high_severity_count == 1:
            risk_level = RiskLevel.MODERATE
            neutral_summary = (
                "Moderate risk: specific organizational inconsistency or unverified institutional claim requires review."
            )
        else:
            risk_level = RiskLevel.LOW
            neutral_summary = (
                "Low risk: organization identity, communication channels, and facility type appear consistent with baseline."
            )

        # 6. Prescribe concrete verification recommendations
        recs: List[str] = []
        if any(s.signal_type.value == "missing_registration_details" for s in signals):
            recs.append("Request official Drug License (Form 20B/21B) or State Registration Certificate.")
        if any(s.signal_type.value == "registration_id_mismatch" for s in signals):
            recs.append("Clarify jurisdiction discrepancy between registration state code and operating address.")
        if any(s.signal_type.value == "type_requirement_mismatch" for s in signals):
            recs.append("Verify institutional handling authorization and clinical infrastructure for requested specialized formulation.")
        if any(s.signal_type.value == "shared_contact_cross_org" for s in signals):
            recs.append("Investigate shared contact coordinates across distinct commercial accounts.")
        if not recs:
            recs.append("Proceed with standard commercial credit and onboarding verification.")

        return OrganizationRiskProfile(
            lead_id=lead_id,
            organization_name=organization_name,
            declared_type=organization_type,
            risk_level=risk_level,
            risk_signals=signals,
            contradiction_count=contradictions,
            missing_evidence_count=missing_count,
            neutral_summary=neutral_summary,
            recommended_verification_steps=recs,
        )
