from typing import Optional
from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from app.core.permissions import get_current_user
from app.db.session import get_db
from app.models.iam import User
from app.models.workflow import Activity
from app.schemas.workflow import ActivityCreateRequest
from app.services.audit_service import record_audit_event
from app.utils.responses import api_response

router = APIRouter()


@router.post("", status_code=status.HTTP_201_CREATED)
def create_activity(
    payload: ActivityCreateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    act = Activity(performed_by_id=current_user.id, **payload.model_dump())
    db.add(act)
    db.flush()
    record_audit_event(
        db,
        action="ACTIVITY_RECORDED",
        entity_type="Activity",
        entity_id=act.id,
        actor=current_user,
        metadata={"activity_type": act.activity_type, "opportunity_id": act.opportunity_id},
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    db.refresh(act)
    return api_response(act, message="Activity recorded.")


@router.get("")
def list_activities(
    lead_id: Optional[str] = None,
    opportunity_id: Optional[str] = None,
    activity_type: Optional[str] = None,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Activity)
    if lead_id:
        q = q.filter(Activity.lead_id == lead_id)
    if opportunity_id:
        q = q.filter(Activity.opportunity_id == opportunity_id)
    if activity_type:
        q = q.filter(Activity.activity_type == activity_type)
    items = q.order_by(Activity.occurred_at.desc()).all()
    return api_response(items, meta={"total": len(items)})
