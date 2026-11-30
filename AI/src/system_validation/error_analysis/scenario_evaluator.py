"""Scenario evaluation engine combining FP and FN tests into precision/recall metrics."""

from __future__ import annotations
from typing import Dict, List, Any, Optional
from pydantic import BaseModel, Field

from .false_positive_analyzer import FalsePositiveAnalyzer
from .false_negative_analyzer import FalseNegativeAnalyzer
from ..pipeline.pipeline_orchestrator import PharmaLeadPipelineOrchestrator


class ScenarioEvaluationSummary(BaseModel):
    """Aggregate metric summary across synthetic benchmark evaluations."""
    total_scenarios_evaluated: int
    true_positives: int
    false_positives: int
    true_negatives: int
    false_negatives: int
    precision: float
    recall: float
    f1_score: float
    false_alarm_rate_percent: float
    missed_detection_rate_percent: float
    disclaimer: str = (
        "Evaluation conducted on synthetic benchmark scenarios. Metrics reflect algorithmic "
        "signal consistency and contextual mitigation behavior; they do not represent real-world "
        "criminal detection guarantees."
    )


class ScenarioEvaluator:
    """Executes combined FP and FN scenario audits and computes benchmark classification metrics."""

    def __init__(self, orchestrator: Optional[PharmaLeadPipelineOrchestrator] = None) -> None:
        self.orchestrator = orchestrator or PharmaLeadPipelineOrchestrator()
        self.fp_analyzer = FalsePositiveAnalyzer(orchestrator=self.orchestrator)
        self.fn_analyzer = FalseNegativeAnalyzer(orchestrator=self.orchestrator)

    def evaluate_all(self) -> ScenarioEvaluationSummary:
        """Execute full scenario evaluation."""
        fp_res = self.fp_analyzer.evaluate_legitimate_exceptions()
        fn_res = self.fn_analyzer.evaluate_suspicious_scenarios()

        # Legitimate cases: expected negative for high-risk flags
        tn = fp_res["total_legitimate_cases"] - fp_res["false_positive_count"]
        fp = fp_res["false_positive_count"]

        # Suspicious cases: expected positive for high-risk flags
        tp = fn_res["total_suspicious_cases"] - fn_res["false_negative_count"]
        fn = fn_res["false_negative_count"]

        total = tp + fp + tn + fn
        precision = round(tp / max(1, (tp + fp)), 3)
        recall = round(tp / max(1, (tp + fn)), 3)
        f1 = round(2 * (precision * recall) / max(0.001, (precision + recall)), 3)

        return ScenarioEvaluationSummary(
            total_scenarios_evaluated=total,
            true_positives=tp,
            false_positives=fp,
            true_negatives=tn,
            false_negatives=fn,
            precision=precision,
            recall=recall,
            f1_score=f1,
            false_alarm_rate_percent=fp_res["false_positive_rate_percent"],
            missed_detection_rate_percent=fn_res["false_negative_rate_percent"],
        )
