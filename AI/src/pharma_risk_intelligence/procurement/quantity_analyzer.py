"""Statistical volume anomaly analyzer with legitimate commercial procurement context.

Identifies statistical quantity spikes relative to facility scale and purchasing baselines
while actively mitigating false alarms for tenders, annual contracts, and hospital expansions.
"""

from __future__ import annotations
import numpy as np
from typing import Dict, List, Any, Optional
from .procurement_schema import (
    ProcurementRecord,
    ProcurementAnomalySignal,
    ProcurementAnomalyType,
)


# Expected typical order quantity caps by facility tier (for standard non-tender procurement)
FACILITY_TYPICAL_CAPS = {
    "Private Clinic": 150,
    "Diagnostic Center": 500,
    "Research Institute": 1000,
    "Government Hospital": 8000,
    "Multispecialty Hospital": 5000,
    "Cancer Institute": 10000,
}


class QuantityAnalyzer:
    """Analyzes requested order volumes against facility baselines and context."""

    def __init__(self) -> None:
        pass

    def analyze_quantity(self, record: ProcurementRecord) -> Optional[ProcurementAnomalySignal]:
        """Evaluate order volume against facility capacity and historical purchasing patterns."""
        q = record.requested_quantity
        org_type = record.organization_type
        hist_avg = record.historical_avg_monthly_quantity

        typical_cap = FACILITY_TYPICAL_CAPS.get(org_type, 500)
        is_mitigated = False
        mitigation_reason: Optional[str] = None

        # Check for legitimate bulk procurement context
        if record.is_tender_or_annual_rfp:
            is_mitigated = True
            mitigation_reason = "Order volume corresponds to a documented formal tender / annual institutional procurement cycle."
        elif record.is_facility_expansion:
            is_mitigated = True
            mitigation_reason = "Order volume corresponds to documented new ward/hospital wing commissioning."
        elif record.purchase_intent in ("tender_rfq", "bulk_procurement") and org_type in ("Multispecialty Hospital", "Cancer Institute", "Government Hospital"):
            is_mitigated = True
            mitigation_reason = f"Institutional {org_type} has verifiable capacity for periodic bulk procurement."

        # Case 1: Spike relative to historical baseline
        if hist_avg is not None and hist_avg > 0:
            ratio = q / hist_avg
            if ratio >= 5.0 and q > typical_cap:
                sev = "MEDIUM" if is_mitigated else "HIGH"
                desc = (
                    f"Requested quantity ({q:,} units) represents a {ratio:.1f}x surge over "
                    f"established monthly baseline ({hist_avg:,.0f} units)."
                )
                if is_mitigated:
                    desc += f" (Context noted: {mitigation_reason})"

                return ProcurementAnomalySignal(
                    anomaly_type=ProcurementAnomalyType.VOLUME_OUTLIER,
                    severity=sev,
                    score=min(1.0, 0.4 + (ratio / 20.0)),
                    description=desc,
                    statistical_details={
                        "requested_quantity": q,
                        "historical_average": hist_avg,
                        "surge_ratio": round(ratio, 2),
                    },
                    is_mitigated_by_legitimate_context=is_mitigated,
                    context_mitigation_reason=mitigation_reason,
                )

        # Case 2: Outsized volume relative to facility type
        if q > (typical_cap * 2):
            ratio_cap = q / typical_cap
            sev = "LOW" if is_mitigated else "HIGH"
            desc = (
                f"Requested quantity ({q:,} units) is {ratio_cap:.1f}x higher than typical operational "
                f"order volume for facility tier '{org_type}' (baseline cap: {typical_cap:,})."
            )
            if is_mitigated:
                desc += f" (Context noted: {mitigation_reason})"

            return ProcurementAnomalySignal(
                anomaly_type=ProcurementAnomalyType.VOLUME_OUTLIER,
                severity=sev,
                score=min(0.95, 0.5 + (ratio_cap / 10.0)),
                description=desc,
                statistical_details={
                    "requested_quantity": q,
                    "typical_tier_cap": typical_cap,
                    "ratio_to_cap": round(ratio_cap, 2),
                },
                is_mitigated_by_legitimate_context=is_mitigated,
                context_mitigation_reason=mitigation_reason,
            )

        return None
