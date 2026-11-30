from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import AppException
from app.core.permissions import ROLE_ADMIN, ROLE_SALES_MANAGER, require_roles
from app.db.session import get_db
from app.models.iam import Role, User
from app.schemas.auth import UserActivationRequest
from app.services.audit_service import record_audit_event
from app.utils.responses import api_response
from app.api.v1.endpoints.auth import ensure_default_roles, serialize_user

router = APIRouter()


@router.get("")
def list_users(
    _user: User = Depends(require_roles([ROLE_ADMIN, ROLE_SALES_MANAGER])),
    db: Session = Depends(get_db),
):
    users = db.query(User).options(joinedload(User.role), joinedload(User.representative_profile)).all()
    return api_response([serialize_user(u) for u in users], meta={"total": len(users)})


@router.get("/roles")
def list_roles(
    _user: User = Depends(require_roles([ROLE_ADMIN, ROLE_SALES_MANAGER])),
    db: Session = Depends(get_db),
):
    ensure_default_roles(db)
    db.commit()
    roles = db.query(Role).all()
    return api_response([{"id": r.id, "name": r.name, "description": r.description} for r in roles])


@router.patch("/{user_id}/activation")
def set_user_activation(
    user_id: str,
    payload: UserActivationRequest,
    request: Request,
    admin_user: User = Depends(require_roles([ROLE_ADMIN])),
    db: Session = Depends(get_db),
):
    target = db.query(User).options(joinedload(User.role)).filter(User.id == user_id).first()
    if not target:
        raise AppException("User not found.", status_code=status.HTTP_404_NOT_FOUND, code="USER_NOT_FOUND")
    target.is_active = payload.is_active
    record_audit_event(
        db,
        action="USER_ACTIVATION_CHANGED",
        entity_type="User",
        entity_id=target.id,
        actor=admin_user,
        metadata={"is_active": payload.is_active},
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    return api_response(serialize_user(target), message="User activation status updated.")
