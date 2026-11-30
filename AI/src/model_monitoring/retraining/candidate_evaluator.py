"""Benchmarking and evaluation of candidate retrained models against active champions.

Evaluates newly trained candidate models alongside the currently approved model on
a shared, unseen evaluation dataset across discriminatory, calibration, and stability metrics.
"""

from __future__ import annotations
import numpy as np
import pandas as pd
from typing import Dict, Any, Tuple, Optional
from pydantic import BaseModel, Field
from ...predictive_ml.training.model_evaluator import evaluate_binary_classifier
from ...predictive_ml.data.dataset_validator import TARGET_COLUMN


class CandidateEvaluationReport(BaseModel):
    """Comparative benchmarking report contrasting a candidate model with the champion."""
    candidate_model_name: str
    champion_model_name: str
    evaluation_sample_count: int
    candidate_metrics: Dict[str, Any]
    champion_metrics: Dict[str, Any]
    metric_improvements: Dict[str, float] = Field(default_factory=dict)
    calibration_delta_brier: float
    summary: str


class CandidateEvaluator:
    """Evaluates candidate models against the currently approved champion model."""

    def __init__(self) -> None:
        pass

    def evaluate_candidate_vs_champion(
        self,
        candidate_model: Any,
        candidate_preprocessor: Any,
        champion_model: Any,
        champion_preprocessor: Any,
        holdout_df: pd.DataFrame,
        candidate_name: str = "Candidate_RF_Retrained",
        champion_name: str = "Champion_RF_v1.0.0",
    ) -> CandidateEvaluationReport:
        """Compare candidate and champion on unseen holdout leads."""
        y_true = holdout_df[TARGET_COLUMN].values.astype(int)

        # 1. Champion Inference
        X_champ = champion_preprocessor.transform(holdout_df)
        champ_pred = champion_model.predict(X_champ)
        champ_prob = champion_model.predict_proba(X_champ)[:, 1]
        champ_metrics = evaluate_binary_classifier(y_true, champ_pred, champ_prob, model_name=champion_name)

        # 2. Candidate Inference
        X_cand = candidate_preprocessor.transform(holdout_df)
        cand_pred = candidate_model.predict(X_cand)
        cand_prob = candidate_model.predict_proba(X_cand)[:, 1]
        cand_metrics = evaluate_binary_classifier(y_true, cand_pred, cand_prob, model_name=candidate_name)

        # 3. Metric Improvements (Candidate - Champion)
        improvements: Dict[str, float] = {
            "accuracy": round(cand_metrics["accuracy"] - champ_metrics["accuracy"], 4),
            "precision": round(cand_metrics["precision"] - champ_metrics["precision"], 4),
            "recall": round(cand_metrics["recall"] - champ_metrics["recall"], 4),
            "f1_score": round(cand_metrics["f1_score"] - champ_metrics["f1_score"], 4),
            "roc_auc": round(cand_metrics["roc_auc"] - champ_metrics["roc_auc"], 4),
            "pr_auc": round(cand_metrics["pr_auc"] - champ_metrics["pr_auc"], 4),
        }

        # Brier delta: lower is better, so (Champion Brier - Candidate Brier) is positive improvement
        cal_improvement = round(champ_metrics["brier_score"] - cand_metrics["brier_score"], 4)

        summary = (
            f"Candidate model ({candidate_name}) vs Champion ({champion_name}) on {len(y_true)} holdout leads: "
            f"F1 delta = {improvements['f1_score']:+.4f}, ROC-AUC delta = {improvements['roc_auc']:+.4f}, "
            f"Brier calibration improvement = {cal_improvement:+.4f}."
        )

        return CandidateEvaluationReport(
            candidate_model_name=candidate_name,
            champion_model_name=champion_name,
            evaluation_sample_count=len(y_true),
            candidate_metrics=cand_metrics,
            champion_metrics=champ_metrics,
            metric_improvements=improvements,
            calibration_delta_brier=cal_improvement,
            summary=summary,
        )
