from typing import Optional
from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from app.core.exceptions import AppException
from app.core.permissions import get_current_user
from app.db.session import get_db
from app.models.iam import User
from app.models.operations import OpportunityRiskFlag, PredictionResult
from app.models.workflow import Opportunity
from app.schemas.operations import (
    OpportunityRiskFlagCreateRequest,
    PredictionResultCreateRequest,
)
from app.services.audit_service import record_audit_event
from app.utils.responses import api_response

router = APIRouter()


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
