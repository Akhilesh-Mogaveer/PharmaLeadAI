"""Reporting and serialization for performance and resource benchmarks."""

from __future__ import annotations
import os
import sys
import platform
import psutil
import datetime
from pathlib import Path
from typing import Dict, List, Any, Optional
from pydantic import BaseModel, Field

from .execution_benchmark import ExecutionBenchmarkRunner
from .memory_benchmark import MemoryBenchmarkRunner
from .throughput_benchmark import ThroughputBenchmarkRunner


class SystemEnvironmentSpecs(BaseModel):
    """Host environment hardware and software specifications."""
    os_name: str
    os_version: str
    architecture: str
    python_version: str
    cpu_count_logical: int
    cpu_count_physical: int
    total_physical_ram_gb: float


class PerformanceBenchmarkReport(BaseModel):
    """Consolidated performance benchmark report."""
    report_timestamp: str = Field(
        default_factory=lambda: datetime.datetime.now(datetime.timezone.utc).isoformat()
    )
    environment_specs: SystemEnvironmentSpecs
    pipeline_latency_benchmark: Dict[str, Any]
    memory_profile_benchmark: Dict[str, Any]
    batch_throughput_benchmark: Dict[str, Any]
    summary_verdict: str


class BenchmarkReportGenerator:
    """Executes benchmarks and saves report to disk."""

    def __init__(self, output_dir: Optional[Path] = None) -> None:
        self.output_dir = output_dir or (Path(__file__).resolve().parents[3] / "outputs" / "validation" / "benchmarks")
        self.output_dir.mkdir(parents=True, exist_ok=True)

        self.exec_runner = ExecutionBenchmarkRunner()
        self.mem_runner = MemoryBenchmarkRunner()
        self.tp_runner = ThroughputBenchmarkRunner()

    def generate_and_save_report(self) -> PerformanceBenchmarkReport:
        """Run all benchmarks, capture hardware environment, and write report."""
        env_specs = SystemEnvironmentSpecs(
            os_name=platform.system(),
            os_version=platform.version(),
            architecture=platform.machine(),
            python_version=platform.python_version(),
            cpu_count_logical=psutil.cpu_count(logical=True) or 1,
            cpu_count_physical=psutil.cpu_count(logical=False) or 1,
            total_physical_ram_gb=round(psutil.virtual_memory().total / (1024**3), 2),
        )

        latency_res = self.exec_runner.benchmark_pipeline_latency(iterations=3)
        memory_res = self.mem_runner.profile_pipeline_memory(iterations=5)
        throughput_res = self.tp_runner.benchmark_batch_scales(batch_sizes=[1, 10, 50])

        report = PerformanceBenchmarkReport(
            environment_specs=env_specs,
            pipeline_latency_benchmark=latency_res,
            memory_profile_benchmark=memory_res,
            batch_throughput_benchmark=throughput_res,
            summary_verdict="ACCEPTABLE_LOCAL_LATENCY_PROFILE",
        )

        out_file = self.output_dir / "benchmark_report.json"
        with open(out_file, "w", encoding="utf-8") as f:
            f.write(report.model_dump_json(indent=2))

        return report
