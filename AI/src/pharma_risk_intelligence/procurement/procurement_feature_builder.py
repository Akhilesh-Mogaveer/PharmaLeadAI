"""Feature engineering transformer for pharmaceutical procurement anomaly detection.

Converts procurement metrics into normalized feature vectors and ratios for outlier
modeling and baseline comparison.
"""

from __future__ import annotations
import numpy as np
import pandas as pd
from typing import Dict, List, Any, Optional
from .procurement_schema import ProcurementRecord


ORGANIZATION_SCALE_MAP = {
    "Cancer Institute": 4.0,
    "Multispecialty Hospital": 3.5,
    "Government Hospital": 3.0,
    "Research Institute": 2.5,
    "Diagnostic Center": 2.0,
    "Private Clinic": 1.0,
}

FEATURE_COLUMNS = [
    "quantity_log",
    "budget_log",
    "quantity_to_history_ratio",
    "unit_value_inr",
    "facility_scale_index",
    "volume_per_facility_scale",
]


class ProcurementFeatureBuilder:
    """Extracts analytical and statistical procurement feature vectors."""

    def __init__(self) -> None:
        pass

    def extract_features_from_record(self, record: ProcurementRecord) -> Dict[str, float]:
        """Convert a ProcurementRecord into numerical model features."""
        q = float(record.requested_quantity)
        b = float(record.estimated_budget_inr)
        hist_avg = record.historical_avg_monthly_quantity

        q_log = float(np.log1p(q))
        b_log = float(np.log1p(b))

        # Historical ratio: default to 1.0 if no prior history
        if hist_avg is not None and hist_avg > 0:
            hist_ratio = float(min(100.0, q / hist_avg))
        else:
            hist_ratio = 1.0

        unit_val = float(b / max(1.0, q))
        scale = ORGANIZATION_SCALE_MAP.get(record.organization_type, 1.5)
        vol_per_scale = float(q_log / scale)

        return {
            "quantity_log": round(q_log, 4),
            "budget_log": round(b_log, 4),
            "quantity_to_history_ratio": round(hist_ratio, 4),
            "unit_value_inr": round(unit_val, 4),
            "facility_scale_index": round(scale, 4),
            "volume_per_facility_scale": round(vol_per_scale, 4),
        }

    def transform_dataframe(self, df: pd.DataFrame) -> pd.DataFrame:
        """Vectorized feature transformation over a batch of procurement leads."""
        res = pd.DataFrame(index=df.index)
        q = df["requested_quantity"].astype(float)
        b = df["budget_inr"].astype(float) if "budget_inr" in df.columns else df.get("estimated_budget_inr", 350000.0).astype(float)

        res["quantity_log"] = np.log1p(q)
        res["budget_log"] = np.log1p(b)

        if "historical_avg_monthly_quantity" in df.columns:
            hist = df["historical_avg_monthly_quantity"].fillna(q).replace(0, 1.0)
            res["quantity_to_history_ratio"] = (q / hist).clip(upper=100.0)
        else:
            res["quantity_to_history_ratio"] = 1.0

        res["unit_value_inr"] = b / q.clip(lower=1.0)

        org_types = df["organization_type"].astype(str) if "organization_type" in df.columns else pd.Series(["Private Clinic"] * len(df))
        res["facility_scale_index"] = org_types.map(ORGANIZATION_SCALE_MAP).fillna(1.5)
        res["volume_per_facility_scale"] = res["quantity_log"] / res["facility_scale_index"]

        return res
