"""Serialization and presentation formatting for data and prediction drift audits.

Formats comprehensive statistical drift metrics into structured JSON and audit markdown.
"""

from __future__ import annotations
import json
import datetime
from pathlib import Path
from typing import Dict, Any, Optional
from .drift_detector import ComprehensiveDriftReport


class DriftReportExporter:
    """Exports and persists comprehensive drift reports."""

    def __init__(self, output_dir: Optional[Path] = None) -> None:
        self.output_dir = output_dir or (Path(__file__).resolve().parents[3] / "outputs" / "reports")
        self.output_dir.mkdir(parents=True, exist_ok=True)

    def save_report(
        self,
        report: ComprehensiveDriftReport,
        report_name: Optional[str] = None,
    ) -> Path:
        """Serialize ComprehensiveDriftReport to JSON."""
        name = report_name or f"DRIFT_AUDIT_{datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%d%H%M%S')}"
        target_path = self.output_dir / f"{name}.json"

        with open(target_path, "w", encoding="utf-8") as f:
            json.dump(report.model_dump(), f, indent=2)

        return target_path

    def format_markdown_summary(self, report: ComprehensiveDriftReport) -> str:
        """Produce an executive markdown summary of the drift audit."""
        lines = [
            f"# AI Model Drift Audit Report",
            f"- **Overall Status**: `{report.overall_drift_status}`",
            f"- **Data Drift Detected**: `{report.data_drift_detected}`",
            f"- **Prediction Drift Detected**: `{report.prediction_drift_detected}`",
            f"- **Reference Leads Sampled**: `{report.reference_sample_count}`",
            f"- **Current Leads Evaluated**: `{report.current_sample_count}`",
            "",
            f"## Drifted Features ({len(report.drifted_features)})",
        ]

        if not report.drifted_features:
            lines.append("No features exceeded statistical drift thresholds.")
        else:
            for feat in report.drifted_features:
                match = next((r for r in report.feature_drift_results if r.feature_name == feat), None)
                if match:
                    lines.append(f"- **{feat}**: {match.interpretation} (PSI={match.psi_score:.3f}, p={match.p_value:.4f})")

        lines.extend([
            "",
            "## Methodological Guardrail",
            f"> {report.methodological_disclaimer}",
            "",
            "## Operational Recommendations",
        ])
        for rec in report.operational_recommendations:
            lines.append(f"1. {rec}")

        return "\n".join(lines)
