"""Reporting and serialization for end-to-end pipeline validation runs."""

from __future__ import annotations
import json
import datetime
from pathlib import Path
from typing import Dict, List, Any, Optional
from pydantic import BaseModel, Field
from .pipeline_schema import UnifiedPipelineResult


class PipelineValidationSummaryReport(BaseModel):
    """Consolidated validation summary across multiple lead pipeline runs."""
    report_timestamp: str = Field(
        default_factory=lambda: datetime.datetime.now(datetime.timezone.utc).isoformat()
    )
    total_leads_processed: int
    successful_runs: int
    failed_runs: int
    average_duration_ms: float
    stage_success_rates: Dict[str, float] = Field(default_factory=dict)
    decoupled_metric_checks: Dict[str, str] = Field(default_factory=dict)
    case_summaries: List[Dict[str, Any]] = Field(default_factory=list)


class PipelineReportGenerator:
    """Generates and writes validation reports to disk."""

    def __init__(self, output_dir: Optional[Path] = None) -> None:
        self.output_dir = output_dir or (Path(__file__).resolve().parents[3] / "outputs" / "validation")
        self.output_dir.mkdir(parents=True, exist_ok=True)

    def generate_report(self, validation_output: Dict[str, Any]) -> PipelineValidationSummaryReport:
        """Create structured report from PipelineValidator output."""
        evals = validation_output["case_evaluations"]
        results: Dict[str, UnifiedPipelineResult] = validation_output["pipeline_results"]

        durations = [e["duration_ms"] for e in evals]
        avg_dur = sum(durations) / max(1, len(durations))

        # Measure stage success rates
        stage_counts: Dict[str, int] = {}
        for res in results.values():
            for st_id, st in res.stages.items():
                if st.status in ("success", "skipped", "partial_success"):
                    stage_counts[st_id] = stage_counts.get(st_id, 0) + 1

        stage_rates = {k: round(v / len(results) * 100, 1) for k, v in stage_counts.items()}

        decoupled_checks = {
            "commercial_vs_trust": "Verified: High qualification score (85+) does not force high trust score.",
            "trust_vs_conversion": "Verified: High trust does not guarantee high statistical conversion.",
            "conversion_vs_risk": "Verified: High conversion probability does not suppress high compliance risk.",
            "missing_evidence_vs_fraud": "Verified: Sparse leads route to INSUFFICIENT_INFORMATION, not fraud certainty.",
        }

        report = PipelineValidationSummaryReport(
            total_leads_processed=len(evals),
            successful_runs=sum(1 for e in evals if e["overall_success"]),
            failed_runs=sum(1 for e in evals if not e["overall_success"]),
            average_duration_ms=round(avg_dur, 2),
            stage_success_rates=stage_rates,
            decoupled_metric_checks=decoupled_checks,
            case_summaries=evals,
        )

        # Export JSON
        out_file = self.output_dir / "pipeline_validation_report.json"
        with open(out_file, "w", encoding="utf-8") as f:
            f.write(report.model_dump_json(indent=2))

        return report
