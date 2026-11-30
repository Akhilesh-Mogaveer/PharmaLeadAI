"""Cross-version comparison engine for model catalog and registry governance.

Generates tabular and metric delta side-by-side comparisons across candidate and
champion model versions to support informed deployment decisions.
"""

from __future__ import annotations
import pandas as pd
from typing import Dict, List, Any, Optional
from pydantic import BaseModel, Field
from .model_registry import ModelRegistryEntry


class ModelComparisonSummary(BaseModel):
    """Structured delta report contrasting two registered model versions."""
    baseline_version: str
    target_version: str
    comparison_table: List[Dict[str, Any]]
    metric_deltas: Dict[str, float] = Field(default_factory=dict)
    summary_verdict: str


class ModelVersionComparator:
    """Compares registered models across architectures, datasets, and performance."""

    def __init__(self) -> None:
        pass

    def compare_models(
        self,
        baseline_entry: ModelRegistryEntry,
        target_entry: ModelRegistryEntry,
    ) -> ModelComparisonSummary:
        """Contrasts baseline champion against candidate target version."""
        rows: List[Dict[str, Any]] = [
            {
                "Attribute": "Algorithm",
                baseline_entry.model_version: baseline_entry.algorithm_name,
                target_entry.model_version: target_entry.algorithm_name,
            },
            {
                "Attribute": "Training Dataset ID",
                baseline_entry.model_version: baseline_entry.training_dataset_id,
                target_entry.model_version: target_entry.training_dataset_id,
            },
            {
                "Attribute": "Approval Status",
                baseline_entry.model_version: baseline_entry.approval_status.value,
                target_entry.model_version: target_entry.approval_status.value,
            },
            {
                "Attribute": "Training Timestamp",
                baseline_entry.model_version: baseline_entry.training_timestamp,
                target_entry.model_version: target_entry.training_timestamp,
            },
        ]

        b_metrics = baseline_entry.evaluation_metrics
        t_metrics = target_entry.evaluation_metrics

        deltas: Dict[str, float] = {}
        for m in ["accuracy", "precision", "recall", "f1_score", "roc_auc", "pr_auc", "brier_score"]:
            b_val = b_metrics.get(m)
            t_val = t_metrics.get(m)
            if b_val is not None and t_val is not None:
                d = round(float(t_val) - float(b_val), 4)
                deltas[m] = d
                rows.append({
                    "Attribute": m.upper(),
                    baseline_entry.model_version: f"{b_val:.4f}",
                    target_entry.model_version: f"{t_val:.4f} ({d:+.4f})",
                })

        # Summary verdict
        f1_d = deltas.get("f1_score", 0.0)
        roc_d = deltas.get("roc_auc", 0.0)
        if f1_d > 0 and roc_d >= 0:
            verdict = f"Target {target_entry.model_version} outperforms baseline {baseline_entry.model_version} with F1 delta {f1_d:+.4f}."
        elif f1_d < 0 or roc_d < 0:
            verdict = f"Baseline {baseline_entry.model_version} retains superior or equal performance against target {target_entry.model_version}."
        else:
            verdict = "Both versions demonstrate comparable metric parity."

        return ModelComparisonSummary(
            baseline_version=baseline_entry.model_version,
            target_version=target_entry.model_version,
            comparison_table=rows,
            metric_deltas=deltas,
            summary_verdict=verdict,
        )
