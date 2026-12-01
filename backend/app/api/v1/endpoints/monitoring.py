"""Phase 7 & 9 Endpoints: Model Monitoring, Prediction Feedback, Drift & AI Readiness."""
from __future__ import annotations

from typing import Any, Optional
from fastapi import APIRouter, Depends, Request, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session, joinedload

from app.ai_adapters.monitoring_adapter import (
    detect_lead_drift_with_ai,
    evaluate_monitoring_performance_with_ai,
    ingest_prediction_feedback_with_ai,
)
from app.ai_adapters.runtime import get_ai_runtime
from app.core.permissions import get_current_user
from app.db.session import get_db
from app.models.crm import Lead
from app.models.iam import User
from app.services.audit_service import record_audit_event
from app.utils.responses import api_response

router = APIRouter()


class FeedbackSubmissionRequest(BaseModel):
    prediction_id: str
    lead_id: str
    feedback_category: str = Field(
        default="sales_rep_correction",
        description="lead_converted | lead_did_not_convert | prediction_correct | prediction_incorrect | sales_rep_correction",
    )
    feedback_source: str = Field(
        default="sales_rep",
        description="sales_rep | crm_webhook | audit_review | erp_billing_feed | automated_telemetry",
    )
    model_name: str = "conversion_model"
    model_version: str = "v1.0.0"
    actual_outcome: Optional[Any] = None
    predicted_outcome: Optional[Any] = None
    predicted_probability: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    correction_explanation: Optional[str] = None
    organization_type: Optional[str] = None
    product_category: Optional[str] = None


@router.get("/health")
def ai_runtime_health(_user: User = Depends(get_current_user)):
    """Inspect AI subsystem module availability and serialized ML artifact validation."""
    runtime = get_ai_runtime()
    report = runtime.get_readiness_report()
    return api_response(report, message="AI subsystem readiness and artifact validation inspected.")


@router.post("/feedback", status_code=status.HTTP_201_CREATED)
def submit_prediction_feedback(
    payload: FeedbackSubmissionRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Phase 7: Validate, segregate ground-truth vs subjective feedback, and update performance tracking."""
    result = ingest_prediction_feedback_with_ai(
        prediction_id=payload.prediction_id,
        lead_id=payload.lead_id,
        feedback_category=payload.feedback_category,
        feedback_source=payload.feedback_source,
        model_name=payload.model_name,
        model_version=payload.model_version,
        actual_outcome=payload.actual_outcome,
        predicted_outcome=payload.predicted_outcome,
        predicted_probability=payload.predicted_probability,
        correction_explanation=payload.correction_explanation,
        organization_type=payload.organization_type,
        product_category=payload.product_category,
    )

    record_audit_event(
        db,
        action="AI_FEEDBACK_INGESTED",
        entity_type="PredictionFeedback",
        entity_id=payload.prediction_id,
        actor=current_user,
        metadata={
            "lead_id": payload.lead_id,
            "accepted": result.get("accepted"),
            "is_verified_ground_truth": result.get("feedback_record", {}).get("is_verified_ground_truth"),
            "model_version": payload.model_version,
        },
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    return api_response(result, message="Prediction feedback validated and ingested.")


@router.get("/performance")
def get_monitoring_performance(
    model_name: str = "conversion_model",
    model_version: str = "v1.0.0",
    _user: User = Depends(get_current_user),
):
    """Phase 7: Retrieve verified ground-truth performance metrics, feedback summary, and model registry."""
    result = evaluate_monitoring_performance_with_ai(
        model_name=model_name,
        model_version=model_version,
    )
    return api_response(result, message="Model monitoring performance summary generated.")


@router.post("/drift")
def evaluate_crm_drift(
    limit: int = 50,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Phase 7: Run statistical covariate & prediction drift check against active CRM leads."""
    leads = (
        db.query(Lead)
        .options(joinedload(Lead.organization), joinedload(Lead.primary_contact))
        .filter(Lead.is_archived.is_(False))
        .limit(max(1, min(100, limit)))
        .all()
    )
    result = detect_lead_drift_with_ai(leads)
    return api_response(result, message="Covariate and prediction drift analysis completed.")
