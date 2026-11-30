"""Memory profiling and peak RAM consumption benchmark."""

from __future__ import annotations
import os
import psutil
import tracemalloc
from typing import Dict, List, Any, Optional

from ..pipeline.pipeline_orchestrator import PharmaLeadPipelineOrchestrator
from ..pipeline.pipeline_validator import PipelineValidator


class MemoryBenchmarkRunner:
    """Profiles memory footprint, peak allocations, and leak tendencies."""

    def __init__(self, orchestrator: Optional[PharmaLeadPipelineOrchestrator] = None) -> None:
        self.orchestrator = orchestrator or PharmaLeadPipelineOrchestrator()

    def profile_pipeline_memory(self, iterations: int = 10) -> Dict[str, Any]:
        """Profile memory growth across repeated pipeline runs."""
        process = psutil.Process(os.getpid())
        ram_before_mb = process.memory_info().rss / (1024 * 1024)

        tracemalloc.start()

        cases = PipelineValidator.get_standard_test_cases()
        complete_case = cases["complete_multispecialty_lead"]

        for _ in range(iterations):
            _ = self.orchestrator.run_pipeline(complete_case)

        current, peak = tracemalloc.get_traced_memory()
        tracemalloc.stop()

        ram_after_mb = process.memory_info().rss / (1024 * 1024)

        return {
            "iterations": iterations,
            "rss_ram_before_mb": round(ram_before_mb, 2),
            "rss_ram_after_mb": round(ram_after_mb, 2),
            "rss_growth_mb": round(ram_after_mb - ram_before_mb, 2),
            "traced_current_mb": round(current / (1024 * 1024), 2),
            "traced_peak_mb": round(peak / (1024 * 1024), 2),
            "average_peak_per_lead_kb": round((peak / 1024) / max(1, iterations), 2),
        }
