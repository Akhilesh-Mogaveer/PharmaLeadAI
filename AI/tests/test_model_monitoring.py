"""Comprehensive unit tests for Phase 7 AI Model Monitoring & Continuous Learning.

Verifies feedback validation, subjective segregation, performance monitoring,
sample sufficiency guards, feature and prediction drift, controlled retraining gating,
and governance compliance.
"""

import pytest
import numpy as np
import pandas as pd
from pathlib import Path

from AI.src.model_monitoring.feedback import (
    FeedbackCategory,
    FeedbackSource,
    FeedbackRecord,
    FeedbackValidator,
    FeedbackProcessor,
    FeedbackAnalyzer,
)
from AI.src.model_monitoring.performance import (
    MetricsCalculator,
    PerformanceTracker,
    PerformanceAnalyzer,
    HealthStatus,
    EvaluationWindow,
)
from AI.src.model_monitoring.drift import (
    FeatureDriftDetector,
    PredictionDriftDetector,
    DriftDetector,
    DriftSeverity,
    calculate_psi,
)
from AI.src.model_monitoring.retraining import (
    TrainingDataBuilder,
    CandidateEvaluator,
    ModelPromotionAdvisor,
    PromotionDecision,
)
from AI.src.model_monitoring.governance import (
    ModelRegistry,
    ModelRegistryEntry,
    ApprovalStatus,
    ModelCardGenerator,
    ModelVersionComparator,
    GovernanceAuditLogger,
    AuditEventType,
)
from AI.src.predictive_ml.data.dataset_generator import generate_synthetic_lead_dataset


@pytest.fixture
def synthetic_leads():
    return generate_synthetic_lead_dataset(n_samples=250, random_seed=42)


def test_feedback_validation_deduplication_and_subjective_segregation():
    """Test 1: Validator prevents duplicates and rejects subjective feedback as ground truth."""
    validator = FeedbackValidator()

    # Case A: Valid verified ERP conversion record
    valid_rec = FeedbackRecord(
        feedback_id="FB-001",
        prediction_id="PRED-101",
        lead_id="LEAD-101",
        model_name="conversion_model",
        model_version="v1.0.0",
        feedback_category=FeedbackCategory.LEAD_CONVERTED,
        actual_outcome=1,
        predicted_outcome=1,
        predicted_probability=0.85,
        feedback_source=FeedbackSource.ERP_BILLING_FEED,
    )
    val_res = validator.validate_record(valid_rec)
    assert val_res.is_valid is True
    assert val_res.is_eligible_for_evaluation is True

    # Case B: Duplicate feedback_id rejected
    dup_res = validator.validate_record(valid_rec)
    assert dup_res.is_valid is False
    assert any("Duplicate feedback_id" in err for err in dup_res.errors)

    # Case C: Subjective sales opinion without verified outcome is valid but NOT eligible for quantitative metrics
    subj_rec = FeedbackRecord(
        feedback_id="FB-002",
        prediction_id="PRED-102",
        lead_id="LEAD-102",
        model_name="conversion_model",
        model_version="v1.0.0",
        feedback_category=FeedbackCategory.PREDICTION_INCORRECT,
        actual_outcome=None,  # Unobserved
        predicted_outcome=1,
        correction_explanation="Sales rep felt customer was unresponsive.",
        feedback_source=FeedbackSource.SALES_REP,
    )
    val_subj = validator.validate_record(subj_rec)
    assert val_subj.is_valid is True
    assert val_subj.is_eligible_for_evaluation is False
    assert any("Subjective perception feedback" in w for w in val_subj.warnings)


def test_feedback_processor_and_analyzer_summary():
    """Test 2: Processor correctly segregates ground-truth from subjective feedback and summarizes metrics."""
    processor = FeedbackProcessor()
    analyzer = FeedbackAnalyzer()

    records = [
        FeedbackRecord(
            feedback_id=f"FB-{i}",
            prediction_id=f"PRED-{i}",
            lead_id=f"LEAD-{i}",
            model_name="conversion_model",
            model_version="v1.0.0",
            feedback_category=FeedbackCategory.LEAD_CONVERTED if i % 2 == 0 else FeedbackCategory.PREDICTION_CORRECT,
            actual_outcome=1 if i % 2 == 0 else None,
            predicted_outcome=1,
            feedback_source=FeedbackSource.CRM_WEBHOOK if i % 2 == 0 else FeedbackSource.SALES_REP,
            organization_type="Multispecialty Hospital",
        )
        for i in range(10)
    ]

    ingest_stats = processor.ingest_batch(records)
    assert ingest_stats["accepted"] == 10
    assert ingest_stats["ground_truth_admitted"] == 5
    assert len(processor.get_ground_truth_records()) == 5
    assert len(processor.get_subjective_records()) == 5

    summary = analyzer.generate_summary(processor.get_all_records())
    assert summary.total_feedback_records == 10
    assert summary.verified_ground_truth_count == 5
    assert summary.subjective_feedback_count == 5
    assert summary.sales_rep_agreement_rate is not None


def test_metrics_calculator_sufficiency_guards_and_binary_metrics():
    """Test 3: Metrics calculator computes binary classification metrics and suppresses evaluation on low samples."""
    calc = MetricsCalculator(min_samples=25)

    # Low sample scenario (< 25)
    y_true_small = [1, 0, 1, 1, 0]
    y_pred_small = [1, 0, 1, 0, 0]
    y_prob_small = [0.8, 0.2, 0.7, 0.4, 0.1]
    small_metrics = calc.calculate_binary_metrics(y_true_small, y_pred_small, y_prob_small)
    assert small_metrics.is_sufficient_sample_size is False
    assert small_metrics.accuracy is None
    assert "below minimum statistical reliability threshold" in small_metrics.insufficient_data_reason

    # Sufficient sample scenario (>= 25)
    np.random.seed(42)
    y_true = np.random.binomial(1, 0.4, size=100)
    y_prob = np.clip(y_true * 0.5 + np.random.normal(0.25, 0.15, size=100), 0.01, 0.99)
    y_pred = (y_prob >= 0.50).astype(int)

    metrics = calc.calculate_binary_metrics(y_true, y_pred, y_prob)
    assert metrics.is_sufficient_sample_size is True
    assert metrics.accuracy is not None
    assert metrics.roc_auc is not None
    assert metrics.brier_score is not None
    assert "mean" in metrics.confidence_distribution


def test_performance_tracker_with_verified_feedback():
    """Test 4: Performance tracker computes window metrics strictly from verified ground-truth records."""
    tracker = PerformanceTracker(MetricsCalculator(min_samples=10))

    feedback_batch = [
        FeedbackRecord(
            feedback_id=f"FB-TRK-{i}",
            prediction_id=f"PRED-{i}",
            lead_id=f"LEAD-{i}",
            model_name="conversion_model",
            model_version="v1.0.0",
            feedback_category=FeedbackCategory.LEAD_CONVERTED if i < 15 else FeedbackCategory.LEAD_DID_NOT_CONVERT,
            actual_outcome=1 if i < 15 else 0,
            predicted_outcome=1 if i < 12 or i == 18 else 0,
            predicted_probability=0.80 if i < 12 else 0.20,
            feedback_source=FeedbackSource.CRM_WEBHOOK,
            is_verified_ground_truth=True,
        )
        for i in range(25)
    ]

    window = EvaluationWindow(
        window_id="WIN-2026-W48",
        start_time="2026-11-20T00:00:00Z",
        end_time="2026-11-30T00:00:00Z",
    )
    result = tracker.evaluate_verified_feedback(feedback_batch, model_name="conversion_model", window=window)
    assert result.is_sufficient_sample_size is True
    assert result.sample_count == 25
    assert len(tracker.get_history()) == 1


def test_performance_analyzer_baseline_comparison_and_degradation():
    """Test 5: Performance analyzer flags metric degradation and assigns appropriate health statuses."""
    analyzer = PerformanceAnalyzer(
        baseline_metrics={"accuracy": 0.75, "f1_score": 0.75, "roc_auc": 0.77, "brier_score": 0.18},
        f1_drop_threshold=-0.05,
    )

    # Case A: Healthy metrics
    calc = MetricsCalculator(min_samples=20)
    y_t = [1]*15 + [0]*15
    y_p = [1]*13 + [0]*2 + [0]*13 + [1]*2
    y_pr = [0.85]*13 + [0.35]*2 + [0.15]*13 + [0.65]*2
    healthy_metrics = calc.calculate_binary_metrics(y_t, y_p, y_pr)
    res_healthy = analyzer.compare_against_baseline(healthy_metrics)
    assert res_healthy.status == HealthStatus.HEALTHY
    assert len(res_healthy.flagged_issues) == 0

    # Case B: Degraded F1
    y_p_deg = [0]*15 + [0]*15  # All predicted negative -> F1 = 0
    y_pr_deg = [0.20]*30
    degraded_metrics = calc.calculate_binary_metrics(y_t, y_p_deg, y_pr_deg)
    res_degraded = analyzer.compare_against_baseline(degraded_metrics)
    assert res_degraded.status == HealthStatus.DEGRADED
    assert any("drop in F1-score" in iss for iss in res_degraded.flagged_issues)


def test_feature_drift_detection_numerical_and_categorical(synthetic_leads):
    """Test 6: Feature drift detector measures KS statistic and PSI on numerical and categorical shifts."""
    ref_df = synthetic_leads.head(150).copy()
    curr_df = synthetic_leads.tail(100).copy()

    detector = FeatureDriftDetector(reference_data=ref_df)

    # 1. Unaltered data should show no significant drift
    res_clean = detector.evaluate_numerical_feature(curr_df, "qualification_score")
    assert res_clean is not None
    assert res_clean.psi_score < 0.25

    # 2. Induce severe numerical distribution shift
    shifted_df = curr_df.copy()
    shifted_df["budget_inr"] = shifted_df["budget_inr"] * 10.0 + 5000000.0
    res_num_drift = detector.evaluate_numerical_feature(shifted_df, "budget_inr")
    assert res_num_drift is not None
    assert res_num_drift.drift_detected is True
    assert res_num_drift.severity in (DriftSeverity.MODERATE, DriftSeverity.SIGNIFICANT)

    # 3. Induce categorical shift
    cat_shifted_df = curr_df.copy()
    cat_shifted_df["organization_type"] = "Research Institute"  # Monolithic category shift
    res_cat_drift = detector.evaluate_categorical_feature(cat_shifted_df, "organization_type")
    assert res_cat_drift is not None
    assert res_cat_drift.drift_detected is True


def test_prediction_drift_detector():
    """Test 7: Prediction drift detector flags shifts in predicted conversion probability distributions."""
    np.random.seed(42)
    ref_probs = np.random.beta(2, 5, size=200)  # Skewed low
    curr_probs_shifted = np.random.beta(5, 2, size=200)  # Skewed high

    detector = PredictionDriftDetector(ref_probabilities=ref_probs)
    drift_res = detector.evaluate_probability_drift(curr_probs_shifted)
    assert drift_res is not None
    assert drift_res.drift_detected is True
    assert drift_res.severity == DriftSeverity.SIGNIFICANT


def test_unified_drift_detector_and_causality_disclaimer(synthetic_leads):
    """Test 8: Unified drift detector includes mandatory methodological causality disclaimer."""
    ref_df = synthetic_leads.head(150)
    curr_df = synthetic_leads.tail(100)

    detector = DriftDetector(reference_data=ref_df)
    report = detector.detect_drift(curr_df)

    assert report.reference_sample_count == 150
    assert report.current_sample_count == 100
    assert "does NOT automatically signify model performance deterioration" in report.methodological_disclaimer


def test_retraining_data_builder_eligibility_gating():
    """Test 9: Retraining builder gates retraining on unverified data, insufficient sample size, and class imbalance."""
    builder = TrainingDataBuilder(min_samples=50, min_class_ratio=0.15)

    # Scenario A: Insufficient samples (< 50)
    small_feedback = [
        FeedbackRecord(
            feedback_id=f"FB-{i}",
            prediction_id=f"P-{i}",
            lead_id=f"L-{i}",
            model_name="conversion_model",
            feedback_category=FeedbackCategory.LEAD_CONVERTED,
            actual_outcome=1,
            is_verified_ground_truth=True,
        )
        for i in range(20)
    ]
    rep_small = builder.audit_eligibility(small_feedback)
    assert rep_small.is_eligible is False
    assert any("Insufficient verified sample volume" in r for r in rep_small.gating_reasons)

    # Scenario B: Sufficient samples (60) with balanced distribution
    balanced_feedback = [
        FeedbackRecord(
            feedback_id=f"FB-B-{i}",
            prediction_id=f"PB-{i}",
            lead_id=f"LB-{i}",
            model_name="conversion_model",
            feedback_category=FeedbackCategory.LEAD_CONVERTED if i < 25 else FeedbackCategory.LEAD_DID_NOT_CONVERT,
            actual_outcome=1 if i < 25 else 0,
            is_verified_ground_truth=True,
        )
        for i in range(60)
    ]
    rep_balanced = builder.audit_eligibility(balanced_feedback)
    assert rep_balanced.is_eligible is True
    assert len(rep_balanced.gating_reasons) == 0


def test_candidate_evaluator_and_model_promotion_rules():
    """Test 10: Promotion advisor enforces human-in-the-loop sign-off and checks promotion gates."""
    advisor = ModelPromotionAdvisor(min_f1_improvement=0.01, min_rocauc_improvement=0.01)

    from AI.src.model_monitoring.retraining.candidate_evaluator import CandidateEvaluationReport

    # Case A: Candidate demonstrates significant improvement
    good_report = CandidateEvaluationReport(
        candidate_model_name="Candidate_v1.1.0",
        champion_model_name="Champion_v1.0.0",
        evaluation_sample_count=200,
        candidate_metrics={"f1_score": 0.78, "roc_auc": 0.80, "brier_score": 0.16},
        champion_metrics={"f1_score": 0.75, "roc_auc": 0.76, "brier_score": 0.17},
        metric_improvements={"f1_score": 0.03, "roc_auc": 0.04},
        calibration_delta_brier=0.01,
        summary="Candidate improved significantly.",
    )
    decision = advisor.evaluate_promotion(good_report)
    assert decision.decision == PromotionDecision.PROMOTION_RECOMMENDED
    assert decision.is_promotion_recommended is True
    assert decision.requires_human_approval is True
    assert decision.auto_promotion_prohibited is True

    # Case B: Candidate regresses calibration
    bad_cal_report = CandidateEvaluationReport(
        candidate_model_name="Candidate_BadCal_v1.1.0",
        champion_model_name="Champion_v1.0.0",
        evaluation_sample_count=200,
        candidate_metrics={"f1_score": 0.78, "roc_auc": 0.80, "brier_score": 0.25},
        champion_metrics={"f1_score": 0.75, "roc_auc": 0.76, "brier_score": 0.17},
        metric_improvements={"f1_score": 0.03, "roc_auc": 0.04},
        calibration_delta_brier=-0.08,  # Regressed by 0.08
        summary="Candidate has poor calibration.",
    )
    dec_bad = advisor.evaluate_promotion(bad_cal_report)
    assert dec_bad.decision == PromotionDecision.PROMOTION_REJECTED
    assert dec_bad.is_promotion_recommended is False


def test_model_registry_card_generator_and_audit_logger(tmp_path):
    """Test 11: Model registry persists metadata, generates model cards, and maintains append-only audit trail."""
    reg_dir = tmp_path / "registry"
    rep_dir = tmp_path / "reports"
    audit_file = tmp_path / "audit.jsonl"

    registry = ModelRegistry(registry_dir=reg_dir)
    card_gen = ModelCardGenerator(output_dir=rep_dir)
    logger = GovernanceAuditLogger(log_path=audit_file)

    entry = ModelRegistryEntry(
        model_name="conversion_model",
        model_version="v1.0.0",
        algorithm_name="Random Forest Classifier",
        training_dataset_id="DATASET-PHARMA-2026-SYNTH-1200",
        dataset_provenance="synthetic_development_dataset",
        training_timestamp="2026-11-30T17:30:00Z",
        feature_list=["qualification_score", "budget_log", "engagement_score"],
        target_definition="1 = Closed PO within 90 days; 0 = lost/disqualified",
        evaluation_metrics={"accuracy": 0.744, "f1_score": 0.7556, "roc_auc": 0.7689, "brier_score": 0.1742},
        artifact_path="AI/outputs/models/conversion_model.joblib",
        approval_status=ApprovalStatus.APPROVED,
        approved_by="MLOps_Architect_Reviewer",
        known_limitations=["Trained on calibrated synthetic distributions."],
    )

    # 1. Registry persistence
    registry.register_model(entry)
    loaded = registry.get_model("conversion_model", "v1.0.0")
    assert loaded is not None
    assert loaded.approval_status == ApprovalStatus.APPROVED

    # 2. Model Card Generation
    card_path = card_gen.export_model_card(entry)
    assert card_path.exists()
    card_text = card_path.read_text(encoding="utf-8")
    assert "MODEL CARD: conversion_model (v1.0.0)" in card_text
    assert "Random Forest Classifier" in card_text

    # 3. Governance Audit Logging
    log_rec = logger.log_event(
        event_type=AuditEventType.APPROVAL_DECISION,
        model_name="conversion_model",
        model_version="v1.0.0",
        actor="Chief_AI_Architect",
        action_details={"status": "APPROVED", "metrics_f1": 0.7556},
        rationale="Passed all Phase 6 validation gates.",
    )
    assert log_rec.event_type == AuditEventType.APPROVAL_DECISION
    events = logger.get_events_for_model("conversion_model")
    assert len(events) == 1
    assert events[0].actor == "Chief_AI_Architect"
