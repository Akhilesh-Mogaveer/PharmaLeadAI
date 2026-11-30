"""Executive performance monitoring report compilation and serialization.

Formats metric trends, health status, and baseline deltas into structured reports
for operational dashboards and compliance documentation.
"""

from __future__ import annotations
import json
import datetime
from pathlib import Path
from typing import Dict, List, Any, Optional
from pydantic import BaseModel, Field
from .metrics_calculator import ModelPerformanceMetrics
from .performance_analyzer import PerformanceComparisonResult, HealthStatus


class ExecutiveMonitoringReport(BaseModel):
    """Complete executive monitoring report for a model over a specific window."""
    report_id: str
    generated_at: str = Field(
        default_factory=lambda: datetime.datetime.now(datetime.timezone.utc).isoformat()
    )
    model_name: str
    model_version: str
    health_status: HealthStatus
    window_description: str
    sample_count: int
    metrics: Dict[str, Any]
    comparison: Optional[PerformanceComparisonResult] = None
    executive_summary: str


class MonitoringReportGenerator:
    """Compiles and exports executive performance reports."""

    def __init__(self, output_dir: Optional[Path] = None) -> None:
        self.output_dir = output_dir or (Path(__file__).resolve().parents[3] / "outputs" / "reports")
        self.output_dir.mkdir(parents=True, exist_ok=True)

    def generate_report(
        self,
        metrics: ModelPerformanceMetrics,
        comparison: Optional[PerformanceComparisonResult] = None,
        window_description: str = "Standard 30-Day Window",
        report_id: Optional[str] = None,
    ) -> ExecutiveMonitoringReport:
        """Create a consolidated monitoring report."""
        rep_id = report_id or f"REP-MON-{datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%d%H%M%S')}"

        status = comparison.status if comparison else (
            HealthStatus.HEALTHY if metrics.is_sufficient_sample_size else HealthStatus.INSUFFICIENT_DATA
        )

        if not metrics.is_sufficient_sample_size:
            summary = (
                f"Model {metrics.model_name} ({metrics.model_version}) was monitored on {metrics.sample_count} samples. "
                "Sample size is insufficient for statistically stable evaluation. No degradation flags raised."
            )
        elif status == HealthStatus.HEALTHY:
            summary = (
                f"Model {metrics.model_name} ({metrics.model_version}) operates in HEALTHY state across {metrics.sample_count} evaluated leads. "
                f"F1-score is {metrics.f1_score:.4f} and ROC-AUC is {metrics.roc_auc:.4f}, within nominal baseline tolerance."
            )
        elif status == HealthStatus.WARNING:
            summary = (
                f"Model {metrics.model_name} ({metrics.model_version}) raised a WARNING state. "
                f"Minor performance decline observed across {metrics.sample_count} leads. Close observation advised."
            )
        else:
            summary = (
                f"CRITICAL: Model {metrics.model_name} ({metrics.model_version}) is DEGRADED. "
                f"F1-score dropped by {comparison.metric_deltas.get('f1_score', 0.0):+.4f}. "
                "Automated retraining evaluation and clinical segment drift inspection are recommended."
            )

        report = ExecutiveMonitoringReport(
            report_id=rep_id,
            model_name=metrics.model_name,
            model_version=metrics.model_version,
            health_status=status,
            window_description=window_description,
            sample_count=metrics.sample_count,
            metrics=metrics.model_dump(),
            comparison=comparison,
            executive_summary=summary,
        )

        # Serialize report to outputs/reports/
        out_file = self.output_dir / f"{rep_id}.json"
        with open(out_file, "w", encoding="utf-8") as f:
            json.dump(report.model_dump(), f, indent=2)

        return report
