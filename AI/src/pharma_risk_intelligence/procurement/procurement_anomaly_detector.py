"""Integrated procurement anomaly detector combining Isolation Forest with contextual heuristics.

Executes unsupervised outlier scoring alongside deterministic domain rules, accounting
for legitimate bulk procurement, seasonal demand, hospital expansions, and public tenders.
"""

from __future__ import annotations
import numpy as np
import pandas as pd
from typing import Dict, List, Any, Optional
from sklearn.ensemble import IsolationForest
from .procurement_schema import (
    ProcurementRecord,
    ProcurementRiskReport,
    ProcurementAnomalySignal,
    ProcurementAnomalyType,
)
from .procurement_feature_builder import ProcurementFeatureBuilder, FEATURE_COLUMNS
from .quantity_analyzer import QuantityAnalyzer
from .frequency_analyzer import FrequencyAnalyzer
from .product_pattern_analyzer import ProductPatternAnalyzer


class ProcurementAnomalyDetector:
    """Detects unusual procurement patterns using Isolation Forest and domain analyzers."""

    def __init__(
        self,
        isolation_forest_contamination: float = 0.05,
        random_state: int = 42,
    ) -> None:
        self.feature_builder = ProcurementFeatureBuilder()
        self.quantity_analyzer = QuantityAnalyzer()
        self.frequency_analyzer = FrequencyAnalyzer()
        self.product_analyzer = ProductPatternAnalyzer()

        # Unsupervised Isolation Forest for multidimensional outlier detection
        self.isolation_forest = IsolationForest(
            contamination=isolation_forest_contamination,
            random_state=random_state,
            n_estimators=100,
        )
        self._is_fitted = False

    def fit_baseline(self, historical_leads_df: pd.DataFrame) -> None:
        """Fit Isolation Forest on historical procurement distribution."""
        X = self.feature_builder.transform_dataframe(historical_leads_df)[FEATURE_COLUMNS]
        self.isolation_forest.fit(X)
        self._is_fitted = True

    def analyze_procurement(
        self,
        record: ProcurementRecord,
        recent_order_timestamps: Optional[List[str]] = None,
    ) -> ProcurementRiskReport:
        """Evaluate a single commercial lead for procurement anomalies."""
        signals: List[ProcurementAnomalySignal] = []

        # 1. Rule & Context Analyzers
        q_sig = self.quantity_analyzer.analyze_quantity(record)
        if q_sig:
            signals.append(q_sig)

        f_sig = self.frequency_analyzer.analyze_frequency(record, recent_order_timestamps)
        if f_sig:
            signals.append(f_sig)

        p_sig = self.product_analyzer.analyze_product_pattern(record)
        if p_sig:
            signals.append(p_sig)

        # 2. Isolation Forest Multidimensional Outlier Scoring
        if_score_raw = 0.0
        if self._is_fitted:
            feat_dict = self.feature_builder.extract_features_from_record(record)
            X_row = pd.DataFrame([feat_dict])[FEATURE_COLUMNS]
            # decision_function yields negative scores for outliers
            norm_anomaly_score = float(self.isolation_forest.decision_function(X_row)[0])
            # Map score to [0, 1] where higher means more anomalous
            if_score_raw = max(0.0, min(1.0, (0.20 - norm_anomaly_score) * 2.5))
            if if_score_raw >= 0.70 and not record.is_tender_or_annual_rfp:
                signals.append(
                    ProcurementAnomalySignal(
                        anomaly_type=ProcurementAnomalyType.VOLUME_OUTLIER,
                        severity="MEDIUM" if record.is_facility_expansion else "HIGH",
                        score=round(if_score_raw, 3),
                        description=(
                            f"Multidimensional Isolation Forest identified significant multivariate outlier "
                            f"(anomaly score: {if_score_raw:.2f}) across quantity, budget, and facility scale."
                        ),
                        statistical_details={"isolation_forest_score": round(if_score_raw, 3)},
                        is_mitigated_by_legitimate_context=record.is_tender_or_annual_rfp or record.is_facility_expansion,
                    )
                )

        # 3. Overall Procurement Anomaly Score Calculation [0, 100]
        # Active mitigation discount: If legitimate bulk procurement context is present, discount score by 60%
        has_bulk_context = record.is_tender_or_annual_rfp or record.is_facility_expansion
        base_score = 15.0  # Nominal baseline

        unmitigated_signals = [s for s in signals if not s.is_mitigated_by_legitimate_context]
        mitigated_signals = [s for s in signals if s.is_mitigated_by_legitimate_context]

        for s in unmitigated_signals:
            if s.severity == "HIGH":
                base_score += 35.0
            elif s.severity == "MEDIUM":
                base_score += 20.0
            else:
                base_score += 10.0

        for s in mitigated_signals:
            # Heavily discounted impact for legitimate context
            base_score += 8.0

        if self._is_fitted and not has_bulk_context:
            base_score += (if_score_raw * 25.0)

        final_score = round(float(np.clip(base_score, 5.0, 95.0)), 1)

        # 4. Anomaly tier
        if final_score >= 70.0:
            tier = "HIGH_ANOMALY"
            summary = (
                f"High procurement anomaly score ({final_score}/100). Order volume or product selection "
                "diverges significantly from facility scale without documented commercial mitigation."
            )
        elif final_score >= 40.0:
            tier = "REVIEW_RECOMMENDED"
            summary = (
                f"Moderate procurement anomaly score ({final_score}/100). Specific purchasing volume or product pattern "
                "warrants account executive discovery."
            )
        else:
            tier = "NORMAL"
            summary = (
                f"Nominal procurement score ({final_score}/100). Purchasing metrics align with facility baseline "
                f"{'(Legitimate bulk tender/expansion context acknowledged)' if has_bulk_context else ''}."
            )

        return ProcurementRiskReport(
            lead_id=record.lead_id,
            overall_procurement_anomaly_score=final_score,
            anomaly_tier=tier,
            anomalies_detected=signals,
            has_legitimate_bulk_context=has_bulk_context,
            summary=summary,
        )
