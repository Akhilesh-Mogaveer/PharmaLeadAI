"""Controlled retraining workflow manager for PharmaLead AI.

Coordinates dataset curation, gating checks, candidate model training, evaluation,
and promotion recommendation while preventing unauthorized production overrides.
"""

from __future__ import annotations
import pandas as pd
from typing import Dict, List, Any, Optional, Tuple
from .training_data_builder import TrainingDataBuilder, RetrainingEligibilityReport
from .candidate_evaluator import CandidateEvaluator, CandidateEvaluationReport
from .model_promotion import ModelPromotionAdvisor, PromotionEvaluationResult
from ...predictive_ml.training.model_trainer import ModelTrainer
from ...predictive_ml.training.dataset_loader import load_and_prepare_dataset
from ...predictive_ml.inference.model_loader import ModelArtifactLoader
from ..feedback.feedback_schema import FeedbackRecord


class RetrainingWorkflowResult:
    """Outcome report of an end-to-end controlled retraining cycle."""

    def __init__(
        self,
        eligibility_report: RetrainingEligibilityReport,
        candidate_eval_report: Optional[CandidateEvaluationReport] = None,
        promotion_result: Optional[PromotionEvaluationResult] = None,
        retrained_candidate_model: Optional[Any] = None,
        retrained_candidate_preprocessor: Optional[Any] = None,
        demonstration_mode: bool = False,
    ) -> None:
        self.eligibility_report = eligibility_report
        self.candidate_eval_report = candidate_eval_report
        self.promotion_result = promotion_result
        self.retrained_candidate_model = retrained_candidate_model
        self.retrained_candidate_preprocessor = retrained_candidate_preprocessor
        self.demonstration_mode = demonstration_mode


class RetrainingManager:
    """Controls and audits the model retraining lifecycle."""

    def __init__(
        self,
        data_builder: Optional[TrainingDataBuilder] = None,
        evaluator: Optional[CandidateEvaluator] = None,
        promotion_advisor: Optional[ModelPromotionAdvisor] = None,
        trainer: Optional[ModelTrainer] = None,
    ) -> None:
        self.data_builder = data_builder or TrainingDataBuilder()
        self.evaluator = evaluator or CandidateEvaluator()
        self.promotion_advisor = promotion_advisor or ModelPromotionAdvisor()
        self.trainer = trainer or ModelTrainer(random_state=42)

    def run_controlled_retraining(
        self,
        base_df: pd.DataFrame,
        holdout_df: pd.DataFrame,
        champion_model: Any,
        champion_preprocessor: Any,
        feedback_records: List[FeedbackRecord],
        allow_dev_demonstration: bool = True,
    ) -> RetrainingWorkflowResult:
        """Execute retraining evaluation, respecting data gating and demonstration controls."""
        # 1. Audit production eligibility
        eligibility = self.data_builder.audit_eligibility(feedback_records)

        if not eligibility.is_eligible:
            if not allow_dev_demonstration:
                return RetrainingWorkflowResult(
                    eligibility_report=eligibility,
                    demonstration_mode=False,
                )

            # In development mode, demonstrate workflow on baseline development dataset
            # with clear disclosure that production retraining is gated.
            train_df = base_df.sample(frac=0.85, random_state=42)
            val_df = base_df.drop(train_df.index)
            demonstration = True
        else:
            updated_df, _ = self.data_builder.build_training_dataframe(base_df, feedback_records)
            train_df = updated_df.sample(frac=0.85, random_state=42)
            val_df = updated_df.drop(train_df.index)
            demonstration = False

        # 2. Train candidate model using Phase 6 pipeline
        from ...predictive_ml.features.feature_builder import compute_engineered_features

        if "budget_log" not in train_df.columns:
            train_df = compute_engineered_features(train_df)
        if "budget_log" not in val_df.columns:
            val_df = compute_engineered_features(val_df)
        if "budget_log" not in holdout_df.columns:
            holdout_df = compute_engineered_features(holdout_df)

        best_name, cand_model, cand_preprocessor, cv_summary, _ = self.trainer.train_and_compare(train_df, val_df)

        # 3. Evaluate candidate vs champion on holdout
        eval_report = self.evaluator.evaluate_candidate_vs_champion(
            candidate_model=cand_model,
            candidate_preprocessor=cand_preprocessor,
            champion_model=champion_model,
            champion_preprocessor=champion_preprocessor,
            holdout_df=holdout_df,
            candidate_name=f"Candidate_{best_name}_v1.1.0",
            champion_name="Champion_RandomForest_v1.0.0",
        )

        # 4. Promotion evaluation
        promotion_result = self.promotion_advisor.evaluate_promotion(eval_report)

        return RetrainingWorkflowResult(
            eligibility_report=eligibility,
            candidate_eval_report=eval_report,
            promotion_result=promotion_result,
            retrained_candidate_model=cand_model,
            retrained_candidate_preprocessor=cand_preprocessor,
            demonstration_mode=demonstration,
        )
