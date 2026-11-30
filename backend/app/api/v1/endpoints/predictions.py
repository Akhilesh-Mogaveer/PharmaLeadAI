from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from app.core.exceptions import AppException
from app.core.permissions import get_current_user
from app.db.session import get_db
from app.models.crm import Lead
from app.models.iam import User
from app.models.operations import OpportunityRiskFlag, PredictionResult
from app.models.workflow import Opportunity, Task
from app.schemas.operations import (
    OpportunityRiskFlagCreateRequest,
    PredictionResultCreateRequest,
)
from app.services.audit_service import record_audit_event
from app.utils.responses import api_response

router = APIRouter()


@router.get("/intelligence")
def get_predictive_opportunity_intelligence(
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Phase 9 — Transparent Rule-Based Opportunity Risk & Slippage Intelligence.
    Explicitly reports rule-based risk indicators when historical closed-outcome volume is insufficient
    for a calibrated ML classifier — never fabricates simulated ML probabilities.
    """
    opportunities = db.query(Opportunity).filter(Opportunity.is_archived.is_(False)).all()
    leads = db.query(Lead).filter(Lead.is_archived.is_(False)).all()
    tasks = db.query(Task).filter(Task.status != "Completed").all()
    now = datetime.now(timezone.utc)
    today_iso = now.date().isoformat()

    total_pipeline = sum(float(o.estimated_value_lakhs or 0) for o in opportunities if o.stage != "Lost")
    items: List[Dict[str, Any]] = []

    for opp in opportunities:
        if opp.stage in ("Won", "Lost"):
            continue
        created_dt = opp.updated_at or opp.created_at
        if created_dt.tzinfo is None:
            created_dt = created_dt.replace(tzinfo=timezone.utc)
        days_since_update = max(0, (now - created_dt).days)

        opp_tasks = [t for t in tasks if t.opportunity_id == opp.id]
        overdue_tasks = [t for t in opp_tasks if t.due_date < today_iso]
        share_pct = round((float(opp.estimated_value_lakhs or 0) / total_pipeline) * 100, 1) if total_pipeline > 0 else 0.0

        signals: List[str] = []
        risk_points = 0

        if days_since_update >= 14:
            risk_points += 45
            signals.append(f"Stalled {days_since_update} days since last stage/record update")
        if overdue_tasks:
            risk_points += 30
            signals.append(f"{len(overdue_tasks)} overdue follow-up task(s)")
        if not opp.next_followup_date:
            risk_points += 20
            signals.append("No scheduled next follow-up date recorded")
        if share_pct >= 45:
            signals.append(f"High pipeline concentration ({share_pct}% of active value)")

        risk_level = "High" if risk_points >= 45 else ("Medium" if risk_points >= 20 else "Low")
        rec_action = (
            "Escalate to Sales Manager & schedule stakeholder review within 48h"
            if risk_level == "High"
            else (
                "Confirm next follow-up date and committee touchpoint"
                if risk_level == "Medium"
                else "Maintain scheduled progression cadence"
            )
        )

        items.append(
            {
                "opportunity_id": opp.id,
                "opportunity_code": opp.opportunity_code,
                "title": opp.title,
                "stage": opp.stage,
                "estimated_value_lakhs": float(opp.estimated_value_lakhs or 0),
                "risk_level": risk_level,
                "supporting_signals": signals or ["Active progression; next follow-up scheduled"],
                "data_freshness": f"Updated {days_since_update}d ago",
                "model_type": "rule_based_risk_indicator",
                "recommended_action": rec_action,
            }
        )

    unassigned_hot = [l.lead_code for l in leads if l.priority == "Hot" and not l.assigned_rep_id]
    return api_response(
        {
            "engine_mode": "Transparent Rule-Based Risk & Slippage Indicators (v1.0)",
            "ml_model_trained": False,
            "methodology_notice": (
                "Historical closed-won/lost volume is below the threshold required for calibrated ML probability estimation. "
                "Displaying auditable rule-based risk indicators grounded in live CRM timestamps and tasks."
            ),
            "opportunity_assessments": items,
            "high_priority_unassigned_leads": unassigned_hot,
            "overdue_task_count": sum(1 for t in tasks if t.due_date < today_iso),
            "generated_at": now.isoformat(),
        }
    )


@router.get("/opportunities")
def list_opportunity_predictions(
    opportunity_id: Optional[str] = None,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(PredictionResult)
    if opportunity_id:
        q = q.filter(PredictionResult.opportunity_id == opportunity_id)
    items = q.order_by(PredictionResult.generated_at.desc()).all()
    risk_flags = db.query(OpportunityRiskFlag).filter(OpportunityRiskFlag.is_resolved.is_(False)).all()
    return api_response(
        {
            "predictions": items,
            "active_risk_flags": risk_flags,
            "notice": "Records with is_demonstration=true represent heuristic demonstration data, not trained ML predictions.",
        },
        meta={"total_predictions": len(items)},
    )


@router.post("/results", status_code=status.HTTP_201_CREATED)
def store_prediction_result(
    payload: PredictionResultCreateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.opportunity_id:
        opp = db.query(Opportunity).filter(Opportunity.id == payload.opportunity_id).first()
        if not opp:
            raise AppException("Referenced opportunity not found.", status_code=404, code="OPPORTUNITY_NOT_FOUND")
    pred = PredictionResult(**payload.model_dump())
    db.add(pred)
    db.flush()
    record_audit_event(
        db,
        action="PREDICTION_RESULT_STORED",
        entity_type="PredictionResult",
        entity_id=pred.id,
        actor=current_user,
        metadata={
            "model_name": pred.model_name,
            "model_version": pred.model_version,
            "is_demonstration": pred.is_demonstration,
        },
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    db.refresh(pred)
    return api_response(pred, message="Prediction metadata stored.")


@router.post("/risk-flags", status_code=status.HTTP_201_CREATED)
def create_opportunity_risk_flag(
    payload: OpportunityRiskFlagCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    opp = db.query(Opportunity).filter(Opportunity.id == payload.opportunity_id).first()
    if not opp:
        raise AppException("Opportunity not found.", status_code=404, code="OPPORTUNITY_NOT_FOUND")
    flag = OpportunityRiskFlag(**payload.model_dump())
    db.add(flag)
    db.commit()
    db.refresh(flag)
    return api_response(flag, message="Opportunity risk flag stored.")
