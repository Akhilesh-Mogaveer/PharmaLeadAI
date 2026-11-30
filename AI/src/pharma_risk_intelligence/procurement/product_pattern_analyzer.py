"""Product category and clinical alignment pattern analyzer.

Evaluates product compatibility with declared facility clinical services and detects
frequent specification instability in procurement requests.
"""

from __future__ import annotations
from typing import Dict, List, Any, Optional
from .procurement_schema import (
    ProcurementRecord,
    ProcurementAnomalySignal,
    ProcurementAnomalyType,
)


FACILITY_CLINICAL_SPECIALTY_ALIGNMENT = {
    "Cancer Institute": ["Oncology", "OncoShield", "Immunotherapy", "Cytotoxic", "Palliative Care"],
    "Diagnostic Center": ["Diagnostic Imaging", "Contrast Media", "Reagents", "Laboratory Assays"],
    "Private Clinic": ["General Therapeutics", "Oral Antibiotics", "Analgesics", "Antihistamines"],
    "Government Hospital": ["Essential Medicines", "Bulk Antibiotics", "Emergency Therapeutics", "Oncology", "Cardiology"],
    "Multispecialty Hospital": ["Oncology", "Cardiology", "Neurology", "Nephrology", "Critical Care", "Surgical"],
}


class ProductPatternAnalyzer:
    """Evaluates product suitability and procurement consistency."""

    def __init__(self) -> None:
        pass

    def analyze_product_pattern(self, record: ProcurementRecord) -> Optional[ProcurementAnomalySignal]:
        """Verify whether product requested aligns with facility medical profile."""
        org_type = record.organization_type
        prod = record.product_category

        # Private clinic requesting cytotoxic bulk active ingredients
        if org_type == "Private Clinic" and any(term.lower() in prod.lower() for term in ["oncology bulk", "radioactive", "controlled substance"]):
            return ProcurementAnomalySignal(
                anomaly_type=ProcurementAnomalyType.PRODUCT_FACILITY_MISMATCH,
                severity="HIGH",
                score=0.85,
                description=(
                    f"Product category '{prod}' is outside typical clinical scope of facility tier '{org_type}'. "
                    "Institutional oncology/surgical handling license required."
                ),
                statistical_details={"declared_type": org_type, "product": prod},
                is_mitigated_by_legitimate_context=False,
            )

        return None
