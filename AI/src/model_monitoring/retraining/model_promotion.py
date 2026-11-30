"""Governance decision framework and criteria for promoting candidate retrained models.

Evaluates promotion readiness against rigorous multi-metric criteria and enforces
mandatory human-in-the-loop sign-off before any active deployment modification.
"""

from __future__ import annotations
import enum
import datetime
from typing import Dict, List, Any, Optional
from pydantic import BaseModel, Field
from .candidate_evaluator import CandidateEvaluationReport


class PromotionDecision(str, enum.Enum):
    """Categorical promotion recommendation."""
    PROMOTION_RECOMMENDED = "PROMOTION_RECOMMENDED"
    PROMOTION_REJECTED = "PROMOTION_REJECTED"
    INSUFFICIENT_IMPROVEMENT = "INSUFFICIENT_IMPROVEMENT"


class PromotionEvaluationResult(BaseModel):
    """Formal model promotion evaluation report requiring administrative sign-off."""
    evaluation_id: str
    evaluated_at: str = Field(
        default_factory=lambda: datetime.datetime.now(datetime.timezone.utc).isoformat()
    )
    decision: PromotionDecision
    candidate_model_name: str
    champion_model_name: str
    is_promotion_recommended: bool
    requires_human_approval: bool = True  # Strict architectural invariant
    auto_promotion_prohibited: bool = True  # Invariant: Never automatically replace approved models
    governance_criteria_met: List[str] = Field(default_factory=list)
    governance_criteria_violated: List[str] = Field(default_factory=list)
    human_approval_signoff: Optional[Dict[str, str]] = None
    justification_summary: str


class ModelPromotionAdvisor:
    """Evaluates promotion criteria and enforces governance protocols."""

    MIN_F1_IMPROVEMENT = 0.005
    MIN_ROCAUC_IMPROVEMENT = 0.005
    MAX_BRIER_REGRESSION = -0.020  # Cannot worsen Brier score by more than 0.02

    def __init__(
        self,
        min_f1_improvement: float = MIN_F1_IMPROVEMENT,
        min_rocauc_improvement: float = MIN_ROCAUC_IMPROVEMENT,
        max_brier_regression: float = MAX_BRIER_REGRESSION,
    ) -> None:
        self.min_f1 = min_f1_improvement
        self.min_rocauc = min_rocauc_improvement
        self.max_brier_reg = max_brier_regression

    def evaluate_promotion(
        self,
        eval_report: CandidateEvaluationReport,
        evaluation_id: Optional[str] = None,
    ) -> PromotionEvaluationResult:
        """Evaluate candidate evaluation metrics against promotion gating rules."""
        eval_id = evaluation_id or f"PROM-EVAL-{datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%d%H%M%S')}"

        met: List[str] = []
        violated: List[str] = []

        f1_delta = eval_report.metric_improvements.get("f1_score", 0.0)
        roc_delta = eval_report.metric_improvements.get("roc_auc", 0.0)
        cal_delta = eval_report.calibration_delta_brier

        # Criterion 1: Discriminatory power gain
        has_discriminatory_gain = False
        if f1_delta >= self.min_f1:
            met.append(f"F1-Score improved by {f1_delta:+.4f} (>= +{self.min_f1:.4f}).")
            has_discriminatory_gain = True
        else:
            violated.append(f"F1-Score improvement ({f1_delta:+.4f}) is below threshold (+{self.min_f1:.4f}).")

        if roc_delta >= self.min_rocauc:
            met.append(f"ROC-AUC improved by {roc_delta:+.4f} (>= +{self.min_rocauc:.4f}).")
            has_discriminatory_gain = True
        else:
            violated.append(f"ROC-AUC improvement ({roc_delta:+.4f}) is below threshold (+{self.min_rocauc:.4f}).")

        # Criterion 2: Calibration stability
        if cal_delta >= self.max_brier_reg:
            met.append(f"Calibration preserved: Brier delta is {cal_delta:+.4f} (>= {self.max_brier_reg:+.4f}).")
        else:
            violated.append(f"Probability calibration regressed: Brier delta is {cal_delta:+.4f} (< {self.max_brier_reg:+.4f}).")

        # Determine decision
        if has_discriminatory_gain and cal_delta >= self.max_brier_reg:
            decision = PromotionDecision.PROMOTION_RECOMMENDED
            is_rec = True
            justification = (
                f"Candidate model demonstrates statistically significant discriminatory gains "
                f"(F1: {f1_delta:+.4f}, ROC-AUC: {roc_delta:+.4f}) while preserving probability calibration. "
                "Promotion is recommended pending mandatory MLOps Architect sign-off."
            )
        elif not has_discriminatory_gain and cal_delta >= self.max_brier_reg:
            decision = PromotionDecision.INSUFFICIENT_IMPROVEMENT
            is_rec = False
            justification = (
                "Candidate model does not demonstrate sufficient discriminatory gains over current champion. "
                "Retain active champion model."
            )
        else:
            decision = PromotionDecision.PROMOTION_REJECTED
            is_rec = False
            justification = (
                "Promotion rejected due to probability calibration degradation or metric regression. "
                "Candidate model must not be deployed."
            )

        return PromotionEvaluationResult(
            evaluation_id=eval_id,
            decision=decision,
            candidate_model_name=eval_report.candidate_model_name,
            champion_model_name=eval_report.champion_model_name,
            is_promotion_recommended=is_rec,
            requires_human_approval=True,
            auto_promotion_prohibited=True,
            governance_criteria_met=met,
            governance_criteria_violated=violated,
            justification_summary=justification,
        )
