from typing import Sequence
import jwt
from fastapi import Depends, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import AppException
from app.core.security import decode_and_validate_token
from app.db.session import get_db
from app.models.iam import User
from app.models.crm import Lead

bearer_scheme = HTTPBearer(auto_error=False)

ROLE_ADMIN = "Administrator"
ROLE_SALES_MANAGER = "Sales Manager"
ROLE_SALES_REP = "Sales Representative"
ROLE_BD_MANAGER = "Business Development Manager"

ALL_ROLES = (ROLE_ADMIN, ROLE_SALES_MANAGER, ROLE_SALES_REP, ROLE_BD_MANAGER)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if not credentials or not credentials.credentials:
        raise AppException(
            "Authentication credentials were not provided.",
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="NOT_AUTHENTICATED",
        )
    try:
        payload = decode_and_validate_token(credentials.credentials, expected_type="access")
    except jwt.ExpiredSignatureError:
        raise AppException(
            "Access token has expired.",
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="TOKEN_EXPIRED",
        )
    except jwt.InvalidTokenError as exc:
        raise AppException(
            f"Invalid authentication token: {exc}",
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="INVALID_TOKEN",
        )

    user_id = payload.get("sub")
    user = (
        db.query(User)
        .options(joinedload(User.role), joinedload(User.representative_profile))
        .filter(User.id == user_id)
        .first()
    )
    if not user:
        raise AppException(
            "Authenticated user no longer exists.",
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="USER_NOT_FOUND",
        )
    if not user.is_active:
        raise AppException(
            "User account is deactivated.",
            status_code=status.HTTP_403_FORBIDDEN,
            code="ACCOUNT_DEACTIVATED",
        )
    return user


def require_roles(allowed_roles: Sequence[str]):
    def _dependency(current_user: User = Depends(get_current_user)) -> User:
        role_name = current_user.role.name if current_user.role else ""
        if role_name not in allowed_roles:
            raise AppException(
                f"Role '{role_name}' is not authorized to perform this action.",
                status_code=status.HTTP_403_FORBIDDEN,
                code="INSUFFICIENT_ROLE_PERMISSIONS",
            )
        return current_user

    return _dependency


def enforce_lead_access(user: User, lead: Lead) -> None:
    """Record-level ownership enforcement for Sales Representatives and BD Managers."""
    role_name = user.role.name if user.role else ""
    if role_name in (ROLE_ADMIN, ROLE_SALES_MANAGER):
        return
    if role_name == ROLE_SALES_REP:
        rep_id = user.representative_profile.id if user.representative_profile else None
        if (rep_id is not None and lead.assigned_rep_id == rep_id) or lead.created_by_id == user.id:
            return
        raise AppException(
            "Sales Representatives may only access assigned or self-created leads.",
            status_code=status.HTTP_403_FORBIDDEN,
            code="LEAD_OWNERSHIP_REQUIRED",
        )
    if role_name == ROLE_BD_MANAGER:
        # BD Managers manage Distributor, Hospital, and Research Institution accounts or self-created leads
        bd_segments = {"Distributor", "Multispecialty Hospital", "Research Institution"}
        if lead.entity_type in bd_segments or lead.created_by_id == user.id:
            return
        raise AppException(
            "Business Development Managers may only access institutional or distributor accounts.",
            status_code=status.HTTP_403_FORBIDDEN,
            code="BD_SEGMENT_SCOPE_REQUIRED",
        )
