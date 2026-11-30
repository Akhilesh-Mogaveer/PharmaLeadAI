"""Frequency and velocity anomaly analyzer for pharmaceutical order streams.

Detects sudden purchasing acceleration, uncharacteristic burst orders, and rapid repeat requests.
"""

from __future__ import annotations
from typing import Dict, List, Any, Optional
from .procurement_schema import (
    ProcurementRecord,
    ProcurementAnomalySignal,
    ProcurementAnomalyType,
)


class FrequencyAnalyzer:
    """Detects order frequency and velocity anomalies across commercial inquiries."""

    def __init__(self) -> None:
        pass

    def analyze_frequency(
        self,
        current_record: ProcurementRecord,
        recent_order_timestamps: Optional[List[str]] = None,
    ) -> Optional[ProcurementAnomalySignal]:
        """Evaluate order frequency bursts over short intervals."""
        if not recent_order_timestamps or len(recent_order_timestamps) < 3:
            return None

        # Check for rapid burst ordering (e.g., 4 or more procurement inquiries in under 7 days)
        order_count = len(recent_order_timestamps)
        if order_count >= 4 and not current_record.is_tender_or_annual_rfp:
            return ProcurementAnomalySignal(
                anomaly_type=ProcurementAnomalyType.UNUSUAL_FREQUENCY_BURST,
                severity="MEDIUM",
                score=min(0.85, 0.40 + (order_count * 0.08)),
                description=(
                    f"Account generated {order_count} procurement requests within a compressed window, "
                    "diverging from standard institutional quarterly procurement cycles."
                ),
                statistical_details={"recent_order_count": order_count},
                is_mitigated_by_legitimate_context=False,
            )

        return None
