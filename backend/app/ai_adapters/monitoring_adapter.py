"""Phase 7 Adapter: AI Model Monitoring, Feedback Intelligence & Drift Detection.

Connects backend monitoring & feedback endpoints directly to `AI.src.model_monitoring`:
- `FeedbackProcessor` & `FeedbackAnalyzer`
- `PerformanceTracker` & `MonitoringReportGenerator`
- `DriftDetector` (`FeatureDriftDetector` + `PredictionDriftDetector`)
- `ModelRegistry` & `ModelCardGenerator`
"""
from __future__ import annotations

from typing import Any, Dict, List, Optional
import uuid

import numpy as np
import pandas as pd

from app.ai_adapters.runtime import (
    AI_MODEL_DIR,
    AI_REGISTRY_DIR,
    ensure_ai_sys_path,
    get_ai_runtime,
    utc_iso_now,
)
from app.ai_adapters.schema_adapters import (
    lead_orm_to_ai_lead_record,
    lead_orm_to_qualification_context,
)
from app.models.crm import Lead

ensure_ai_sys_path()

from AI.src.lead_qualification.service import LeadQualificationService  # noqa: E402
from AI.src.lead_verification.verification_service import LeadVerificationService  # noqa: E402
from AI.src.model_monitoring.drift.drift_detector import DriftDetector  # noqa: E402
from AI.src.model_monitoring.feedback.feedback_analyzer import FeedbackAnalyzer  # noqa: E402
from AI.src.model_monitoring.feedback.feedback_processor import FeedbackProcessor  # noqa: E402
from AI.src.model_monitoring.feedback.feedback_schema import (  # noqa: E402
    FeedbackCategory,
    FeedbackRecord,
    FeedbackSource,
)
from AI.src.model_monitoring.governance.model_registry import ModelRegistry  # noqa: E402
from AI.src.model_monitoring.performance.performance_tracker import PerformanceTracker  # noqa: E402
from AI.src.predictive_ml.data.dataset_generator import generate_synthetic_lead_dataset  # noqa: E402
from AI.src.predictive_ml.features.feature_builder import (  # noqa: E402
    FeatureBuilder,
    compute_engineered_features,
)


def ingest_prediction_feedback_with_ai(
    prediction_id: str,
    lead_id: str,
    feedback_category: str,
    feedback_source: str = "sales_rep",
    model_name: str = "conversion_model",
    model_version: str = "v1.0.0",
    actual_outcome: Optional[Any] = None,
    predicted_outcome: Optional[Any] = None,
    predicted_probability: Optional[float] = None,
    correction_explanation: Optional[str] = None,
    organization_type: Optional[str] = None,
    product_category: Optional[str] = None,
) -> Dict[str, Any]:
    """Validate, segregate, and ingest prediction feedback via AI Phase 7 FeedbackProcessor."""
    runtime = get_ai_runtime()

    def _run() -> Dict[str, Any]:
        processor: FeedbackProcessor = runtime.get_or_create_service(
            "phase7_feedback_processor", lambda: FeedbackProcessor()
        )
        analyzer: FeedbackAnalyzer = runtime.get_or_create_service(
            "phase7_feedback_analyzer", lambda: FeedbackAnalyzer()
        )
        tracker: PerformanceTracker = runtime.get_or_create_service(
            "phase7_performance_tracker", lambda: PerformanceTracker()
        )

        cat_enum = (
            FeedbackCategory(feedback_category)
            if feedback_category in {c.value for c in FeedbackCategory}
            else FeedbackCategory.SALES_REP_CORRECTION
        )
        src_enum = (
            FeedbackSource(feedback_source)
            if feedback_source in {s.value for s in FeedbackSource}
            else FeedbackSource.SALES_REP
        )

        rec = FeedbackRecord(
            feedback_id=f"FB-{uuid.uuid4().hex[:10].upper()}",
            prediction_id=prediction_id,
            lead_id=lead_id,
            model_name=model_name,
            model_version=model_version,
            feedback_category=cat_enum,
            actual_outcome=actual_outcome,
            predicted_outcome=predicted_outcome,
            predicted_probability=predicted_probability,
            correction_explanation=correction_explanation,
            feedback_source=src_enum,
            organization_type=organization_type,
            product_category=product_category,
            provenance_metadata={"ingested_via": "backend_monitoring_adapter"},
        )

        accepted, val_res = processor.ingest_feedback(rec)
        summary = analyzer.generate_summary(processor.get_all_records())
        gt_records = processor.get_ground_truth_records()
        metrics = tracker.evaluate_verified_feedback(
            feedback_records=gt_records,
            model_name=model_name,
            model_version=model_version,
        )

        return {
            "accepted": accepted,
            "feedback_record": rec.model_dump(),
            "validation": val_res.model_dump(),
            "feedback_summary": summary.model_dump(),
            "live_performance_metrics": metrics.model_dump(),
            "source_service": "AI.src.model_monitoring.feedback",
            "model_version": model_version,
            "is_fallback": False,
            "ingested_at": utc_iso_now(),
        }

    result, err, elapsed_ms = runtime.run_with_timeout("phase7_ingest_feedback", _run, timeout_seconds=8.0)
    if result is not None:
        result["elapsed_ms"] = elapsed_ms
        return result

    return {
        "accepted": False,
        "is_fallback": True,
        "fallback_reason": err,
        "source_service": "backend_fallback_monitoring",
        "elapsed_ms": elapsed_ms,
        "ingested_at": utc_iso_now(),
    }


def evaluate_monitoring_performance_with_ai(
    model_name: str = "conversion_model",
    model_version: str = "v1.0.0",
) -> Dict[str, Any]:
    """Return current Phase 7 feedback summary, ground-truth metrics, and model registry state."""
    runtime = get_ai_runtime()

    def _run() -> Dict[str, Any]:
        processor: FeedbackProcessor = runtime.get_or_create_service(
            "phase7_feedback_processor", lambda: FeedbackProcessor()
        )
        analyzer: FeedbackAnalyzer = runtime.get_or_create_service(
            "phase7_feedback_analyzer", lambda: FeedbackAnalyzer()
        )
        tracker: PerformanceTracker = runtime.get_or_create_service(
            "phase7_performance_tracker", lambda: PerformanceTracker()
        )
        registry: ModelRegistry = runtime.get_or_create_service(
            "phase7_model_registry",
            lambda: ModelRegistry(registry_dir=AI_REGISTRY_DIR),
        )

        all_records = processor.get_all_records()
        gt_records = processor.get_ground_truth_records()
        summary = analyzer.generate_summary(all_records)
        metrics = tracker.evaluate_verified_feedback(
            feedback_records=gt_records,
            model_name=model_name,
            model_version=model_version,
        )
        registered_models = registry.list_models()
        artifact_status = runtime.validate_ml_artifacts()

        return {
            "feedback_summary": summary.model_dump(),
            "performance_metrics": metrics.model_dump(),
            "registered_models": [m.model_dump() for m in registered_models],
            "artifact_validation": artifact_status.to_dict(),
            "source_service": "AI.src.model_monitoring",
            "model_version": artifact_status.model_version,
            "is_fallback": False,
            "evaluated_at": utc_iso_now(),
        }

    result, err, elapsed_ms = runtime.run_with_timeout("phase7_monitoring_status", _run, timeout_seconds=8.0)
    if result is not None:
        result["elapsed_ms"] = elapsed_ms
        return result

    return {
        "is_fallback": True,
        "fallback_reason": err,
        "source_service": "backend_fallback_monitoring",
        "elapsed_ms": elapsed_ms,
        "evaluated_at": utc_iso_now(),
    }


def detect_lead_drift_with_ai(leads: List[Lead]) -> Dict[str, Any]:
    """Evaluate feature & prediction distribution drift across active CRM leads via Phase 7 DriftDetector."""
    runtime = get_ai_runtime()

    def _run() -> Dict[str, Any]:
        # Generate or load documented reference feature baseline
        ref_df = runtime.get_or_create_service(
            "phase7_reference_df",
            lambda: compute_engineered_features(generate_synthetic_lead_dataset(n_samples=250, random_seed=42)),
        )

        qual_svc: LeadQualificationService = runtime.get_or_create_service(
            "phase2_qualification", lambda: LeadQualificationService()
        )
        ver_svc: LeadVerificationService = runtime.get_or_create_service(
            "phase3_verification", lambda: LeadVerificationService()
        )
        builder = FeatureBuilder()

        curr_rows: List[Dict[str, Any]] = []
        curr_probs: List[float] = []
        for l in leads:
            rec = lead_orm_to_ai_lead_record(l)
            q_res = qual_svc.qualify_lead(rec, context=lead_orm_to_qualification_context(l))
            v_res = ver_svc.verify_lead(rec)
            vec = builder.build_features_from_subsystems(rec, qualification_result=q_res, verification_result=v_res)
            curr_rows.append(vec.model_dump())
            if l.conversion_probability is not None:
                curr_probs.append(float(l.conversion_probability))

        if not curr_rows:
            return {
                "data_drift_detected": False,
                "prediction_drift_detected": False,
                "overall_drift_status": "NO_DRIFT",
                "current_sample_count": 0,
                "notice": "No active leads available for drift evaluation.",
                "source_service": "AI.src.model_monitoring.drift",
                "is_fallback": False,
                "evaluated_at": utc_iso_now(),
            }

        curr_df = compute_engineered_features(pd.DataFrame(curr_rows))
        ref_probs = np.clip(ref_df["qualification_score"].to_numpy(dtype=float) / 100.0 * 0.85, 0.05, 0.95)
        detector = DriftDetector(reference_data=ref_df, reference_probabilities=ref_probs)
        report = detector.detect_drift(
            current_data=curr_df,
            current_probabilities=np.array(curr_probs, dtype=float) if curr_probs else None,
        )
        return {
            **report.model_dump(),
            "source_service": "AI.src.model_monitoring.drift.drift_detector",
            "model_version": "phase7-drift-v1.0",
            "is_fallback": False,
            "evaluated_at": utc_iso_now(),
        }

    result, err, elapsed_ms = runtime.run_with_timeout("phase7_detect_drift", _run, timeout_seconds=12.0)
    if result is not None:
        result["elapsed_ms"] = elapsed_ms
        return result

    return {
        "data_drift_detected": False,
        "overall_drift_status": "UNKNOWN",
        "is_fallback": True,
        "fallback_reason": err,
        "source_service": "backend_fallback_drift",
        "elapsed_ms": elapsed_ms,
        "evaluated_at": utc_iso_now(),
    }
