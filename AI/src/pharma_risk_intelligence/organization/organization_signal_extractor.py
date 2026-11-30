"""Signal extractor for suspicious organization indicators in pharmaceutical leads.

Extracts potential risk signals from organizational attributes, strictly separating
missing data points from contradictory data, and preserving evidence provenance.
"""

from __future__ import annotations
import re
from typing import Dict, List, Any, Optional
from .organization_risk_schema import (
    OrganizationRiskSignal,
    OrganizationRiskSignalType,
    EvidenceStatus,
)


FREE_EMAIL_DOMAINS = {
    "gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "rediffmail.com", "yandex.com"
}

# Controlled therapeutic categories requiring institutional infrastructure
RESTRICTED_THERAPEUTICS = {
    "Oncology Bulk API",
    "Radioactive Tracers",
    "Controlled Substances Schedule X",
    "Cold-Chain High Volume Vaccines",
    "Cytotoxic Formulations",
}


class OrganizationSignalExtractor:
    """Extracts factual consistency and risk signals from organizational metadata."""

    def __init__(self) -> None:
        pass

    def extract_signals(
        self,
        organization_name: str,
        organization_type: str,
        email: Optional[str] = None,
        phone: Optional[str] = None,
        registration_id: Optional[str] = None,  # e.g., GSTIN, Drug License, CIN
        address: Optional[str] = None,
        requested_product: Optional[str] = None,
        requested_quantity: Optional[int] = None,
        source_document: str = "LeadSubmission",
    ) -> List[OrganizationRiskSignal]:
        """Extract domain and organizational risk signals."""
        signals: List[OrganizationRiskSignal] = []

        # 1. Registration Detail Examination
        if not registration_id or not str(registration_id).strip():
            signals.append(
                OrganizationRiskSignal(
                    signal_type=OrganizationRiskSignalType.MISSING_REGISTRATION_DETAILS,
                    severity="LOW",
                    evidence_status=EvidenceStatus.MISSING_EVIDENCE,
                    description="Official drug license or corporate registration number was not provided in submission.",
                    evidence_source=source_document,
                    confidence=0.95,
                )
            )
        else:
            clean_reg = str(registration_id).strip().upper()
            # Simple format sanity check for Indian GSTIN (15 alphanumeric characters)
            if len(clean_reg) == 15 and clean_reg[:2].isdigit():
                # State code extraction
                gstin_state_code = clean_reg[:2]
                if address:
                    addr_lower = address.lower()
                    # Check obvious state contradictions (e.g., Maharashtra is 27, Delhi is 07, Karnataka is 29)
                    state_map = {"27": "maharashtra", "07": "delhi", "29": "karnataka", "33": "tamil nadu", "24": "gujarat"}
                    expected_state = state_map.get(gstin_state_code)
                    if expected_state and expected_state not in addr_lower and ("mumbai" in addr_lower or "delhi" in addr_lower or "bangalore" in addr_lower):
                        # Detect potential address mismatch
                        if ("delhi" in addr_lower and gstin_state_code == "27") or ("mumbai" in addr_lower and gstin_state_code == "07"):
                            signals.append(
                                OrganizationRiskSignal(
                                    signal_type=OrganizationRiskSignalType.REGISTRATION_ID_MISMATCH,
                                    severity="HIGH",
                                    evidence_status=EvidenceStatus.CONTRADICTORY,
                                    description=(
                                        f"Registration identifier state code prefix ({gstin_state_code}) contradicts "
                                        f"the physical location stated in the business address ({address})."
                                    ),
                                    evidence_source=source_document,
                                    confidence=0.85,
                                    contradictory_values={
                                        "gstin_state_code": gstin_state_code,
                                        "submitted_address": address,
                                    },
                                )
                            )

        # 1b. Address and Direct Contact Completeness Examination
        if not address or not str(address).strip():
            signals.append(
                OrganizationRiskSignal(
                    signal_type=OrganizationRiskSignalType.UNVERIFIABLE_BUSINESS_CLAIM,
                    severity="LOW",
                    evidence_status=EvidenceStatus.MISSING_EVIDENCE,
                    description="Physical operating address was not provided in submission.",
                    evidence_source=source_document,
                    confidence=0.90,
                )
            )

        if not phone and not email:
            signals.append(
                OrganizationRiskSignal(
                    signal_type=OrganizationRiskSignalType.UNVERIFIABLE_BUSINESS_CLAIM,
                    severity="LOW",
                    evidence_status=EvidenceStatus.MISSING_EVIDENCE,
                    description="Direct contact telephone and email were not provided in submission.",
                    evidence_source=source_document,
                    confidence=0.90,
                )
            )

        # 2. Communication Domain Risk
        if email:
            domain = email.split("@")[-1].lower() if "@" in email else ""
            if domain in FREE_EMAIL_DOMAINS and organization_type in ("Multispecialty Hospital", "Cancer Institute", "Government Hospital"):
                signals.append(
                    OrganizationRiskSignal(
                        signal_type=OrganizationRiskSignalType.SUSPICIOUS_COMMUNICATION_DOMAIN,
                        severity="MEDIUM",
                        evidence_status=EvidenceStatus.UNVERIFIABLE,
                        description=(
                            f"Institutional organization ({organization_type}) communicating via generic free email provider (@{domain}) "
                            "rather than verified institutional domain."
                        ),
                        evidence_source=source_document,
                        confidence=0.90,
                    )
                )

        # 3. Organization Type vs. Product Capability Alignment
        if requested_product and organization_type:
            prod_clean = str(requested_product).strip()
            org_lower = organization_type.lower()

            if any(rp.lower() in prod_clean.lower() for rp in RESTRICTED_THERAPEUTICS):
                if "clinic" in org_lower or "retail" in org_lower or "diagnostic" in org_lower:
                    signals.append(
                        OrganizationRiskSignal(
                            signal_type=OrganizationRiskSignalType.TYPE_REQUIREMENT_MISMATCH,
                            severity="HIGH",
                            evidence_status=EvidenceStatus.CONTRADICTORY,
                            description=(
                                f"Declared facility type '{organization_type}' typically lacks regulatory licensing "
                                f"or clinical infrastructure for requested high-risk product category: '{requested_product}'."
                            ),
                            evidence_source=source_document,
                            confidence=0.88,
                            contradictory_values={
                                "declared_type": organization_type,
                                "requested_product": requested_product,
                            },
                        )
                    )

        # 4. Outsized Volume vs Facility Type
        if requested_quantity and requested_quantity >= 5000:
            if "clinic" in organization_type.lower() or "individual" in organization_type.lower():
                signals.append(
                    OrganizationRiskSignal(
                        signal_type=OrganizationRiskSignalType.UNVERIFIABLE_BUSINESS_CLAIM,
                        severity="HIGH",
                        evidence_status=EvidenceStatus.UNVERIFIABLE,
                        description=(
                            f"Disproportionately large procurement volume ({requested_quantity:,} units) requested by single "
                            f"facility '{organization_type}'. Requires formal commercial capacity audit."
                        ),
                        evidence_source=source_document,
                        confidence=0.85,
                    )
                )

        return signals
