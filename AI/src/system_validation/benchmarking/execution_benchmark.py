"""Execution timing benchmark across individual phases and unified pipeline."""

from __future__ import annotations
import time
import numpy as np
from typing import Dict, List, Any, Optional

from ..pipeline.pipeline_orchestrator import PharmaLeadPipelineOrchestrator
from ..pipeline.pipeline_validator import PipelineValidator


class ExecutionBenchmarkRunner:
    """Benchmarks latency across individual stages and complete pipeline iterations."""

    def __init__(self, orchestrator: Optional[PharmaLeadPipelineOrchestrator] = None) -> None:
        self.orchestrator = orchestrator or PharmaLeadPipelineOrchestrator()

    def benchmark_pipeline_latency(self, iterations: int = 5) -> Dict[str, Any]:
        """Execute repeated pipeline runs and compute latency distributions."""
        cases = PipelineValidator.get_standard_test_cases()
        complete_case = cases["complete_multispecialty_lead"]

        latencies_ms = []
        stage_latencies: Dict[str, List[float]] = {}

        for _ in range(iterations):
            t0 = time.perf_counter()
            res = self.orchestrator.run_pipeline(complete_case)
            total_elapsed = (time.perf_counter() - t0) * 1000
            latencies_ms.append(total_elapsed)

            for st_id, st in res.stages.items():
                if st_id not in stage_latencies:
                    stage_latencies[st_id] = []
                stage_latencies[st_id].append(st.duration_ms)

        stage_breakdown = {}
        for st_id, l_list in stage_latencies.items():
            stage_breakdown[st_id] = {
                "mean_ms": round(float(np.mean(l_list)), 2),
                "min_ms": round(float(np.min(l_list)), 2),
                "max_ms": round(float(np.max(l_list)), 2),
            }

        return {
            "iterations": iterations,
            "mean_total_latency_ms": round(float(np.mean(latencies_ms)), 2),
            "median_total_latency_ms": round(float(np.median(latencies_ms)), 2),
            "min_total_latency_ms": round(float(np.min(latencies_ms)), 2),
            "max_total_latency_ms": round(float(np.max(latencies_ms)), 2),
            "std_dev_ms": round(float(np.std(latencies_ms)), 2),
            "stage_breakdown": stage_breakdown,
        }
