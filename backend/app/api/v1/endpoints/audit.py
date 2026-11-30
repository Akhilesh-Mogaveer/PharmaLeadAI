from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.permissions import ROLE_ADMIN, ROLE_SALES_MANAGER, require_roles
from app.db.session import get_db
from app.models.iam import User
from app.models.operations import AuditLog
from app.utils.responses import api_response

router = APIRouter()


@router.get("/logs")
def list_audit_logs(
    action: Optional[str] = None,
    entity_type: Optional[str] = None,
    entity_id: Optional[str] = None,
    limit: int = Query(default=100, ge=1, le=500),
    _user: User = Depends(require_roles([ROLE_ADMIN, ROLE_SALES_MANAGER])),
    db: Session = Depends(get_db),
):
    q = db.query(AuditLog)
    if action:
        q = q.filter(AuditLog.action == action)
    if entity_type:
        q = q.filter(AuditLog.entity_type == entity_type)
    if entity_id:
        q = q.filter(AuditLog.entity_id == entity_id)
    items = q.order_by(AuditLog.created_at.desc()).limit(limit).all()
    return api_response(items, meta={"total": len(items), "immutable": True})
