"""Throughput benchmark measuring leads/sec capacity across varying batch scales."""

from __future__ import annotations
import time
from typing import Dict, List, Any, Optional

from ...predictive_ml.data.dataset_generator import generate_synthetic_lead_dataset
from ...predictive_ml.inference.prediction_service import LeadPredictionService
from ...predictive_ml.features.feature_builder import FeatureBuilder, compute_engineered_features


class ThroughputBenchmarkRunner:
    """Measures batch processing capacity and throughput (records/sec)."""

    def __init__(self, service: Optional[LeadPredictionService] = None) -> None:
        self.service = service or LeadPredictionService()
        self.feature_builder = FeatureBuilder()

    def benchmark_batch_scales(self, batch_sizes: List[int] = [1, 10, 50, 100]) -> Dict[str, Any]:
        """Measure inference throughput across batch sizes."""
        # Generate maximum batch
        max_batch = max(batch_sizes)
        test_df = generate_synthetic_lead_dataset(n_samples=max_batch, random_seed=42)

        batch_results = []
        for bs in batch_sizes:
            sub_df = test_df.iloc[:bs].copy()

            t0 = time.perf_counter()
            eng_df = compute_engineered_features(sub_df)
            feature_prep_ms = (time.perf_counter() - t0) * 1000

            t1 = time.perf_counter()
            pred_res = self.service.predict_batch(eng_df)
            inference_ms = (time.perf_counter() - t1) * 1000

            total_ms = feature_prep_ms + inference_ms
            leads_per_sec = round(bs / (total_ms / 1000.0), 2) if total_ms > 0 else 0.0

            batch_results.append({
                "batch_size": bs,
                "total_time_ms": round(total_ms, 2),
                "feature_prep_ms": round(feature_prep_ms, 2),
                "inference_ms": round(inference_ms, 2),
                "throughput_leads_per_second": leads_per_sec,
                "latency_per_lead_ms": round(total_ms / bs, 2),
            })

        return {
            "batch_scales_evaluated": batch_sizes,
            "results": batch_results,
        }
