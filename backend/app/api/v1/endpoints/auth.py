import jwt
from fastapi import APIRouter, Depends, Request, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import AppException
from app.core.permissions import ALL_ROLES, bearer_scheme, get_current_user
from app.core.security import (
    create_token,
    decode_and_validate_token,
    hash_password,
    revoke_token_jti,
    verify_password,
)
from app.db.session import get_db
from app.models.iam import Role, User
from app.schemas.auth import (
    ChangePasswordRequest,
    LoginRequest,
    RefreshTokenRequest,
    UserRegisterRequest,
)
from app.services.audit_service import record_audit_event
from app.utils.responses import api_response

router = APIRouter()


def ensure_default_roles(db: Session) -> dict[str, Role]:
    existing = {r.name: r for r in db.query(Role).all()}
    for rname in ALL_ROLES:
        if rname not in existing:
            role = Role(name=rname, description=f"{rname} system role")
            db.add(role)
            db.flush()
            existing[rname] = role
    return existing


def serialize_user(user: User) -> dict:
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "is_active": user.is_active,
        "phone": user.phone,
        "role": user.role.name if user.role else None,
        "representative_id": user.representative_profile.id if user.representative_profile else None,
    }


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register_user(
    payload: UserRegisterRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    roles = ensure_default_roles(db)
    if payload.role_name not in roles:
        raise AppException(
            f"Unsupported role '{payload.role_name}'. Valid roles: {', '.join(ALL_ROLES)}",
            status_code=status.HTTP_400_BAD_REQUEST,
            code="INVALID_ROLE",
        )
    email_lower = payload.email.lower()
    if db.query(User).filter(User.email == email_lower).first():
        raise AppException(
            "A user with this email already exists.",
            status_code=status.HTTP_409_CONFLICT,
            code="EMAIL_ALREADY_REGISTERED",
        )

    user = User(
        email=email_lower,
        full_name=payload.full_name,
        password_hash=hash_password(payload.password),
        role_id=roles[payload.role_name].id,
        phone=payload.phone,
        is_active=True,
    )
    db.add(user)
    db.flush()
    user.role = roles[payload.role_name]

    record_audit_event(
        db,
        action="USER_REGISTERED",
        entity_type="User",
        entity_id=user.id,
        actor=user,
        metadata={"role": payload.role_name},
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    return api_response(serialize_user(user), message="User registered successfully.")


@router.post("/login")
def login(
    payload: LoginRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    user = (
        db.query(User)
        .options(joinedload(User.role), joinedload(User.representative_profile))
        .filter(User.email == payload.email.lower())
        .first()
    )
    if not user or not verify_password(payload.password, user.password_hash):
        raise AppException(
            "Invalid email or password.",
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="INVALID_CREDENTIALS",
        )
    if not user.is_active:
        raise AppException(
            "User account is deactivated.",
            status_code=status.HTTP_403_FORBIDDEN,
            code="ACCOUNT_DEACTIVATED",
        )

    role_name = user.role.name if user.role else "Sales Representative"
    access_token = create_token(user.id, role_name, token_type="access")
    refresh_token = create_token(user.id, role_name, token_type="refresh")

    record_audit_event(
        db,
        action="USER_LOGIN",
        entity_type="User",
        entity_id=user.id,
        actor=user,
        metadata={"email": user.email},
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    return api_response(
        {
            "access_token": access_token,
            "refresh_token": refresh_token,
            "token_type": "bearer",
            "user": serialize_user(user),
        },
        message="Login successful.",
    )


@router.post("/refresh")
def refresh_access_token(
    payload: RefreshTokenRequest,
    db: Session = Depends(get_db),
):
    try:
        decoded = decode_and_validate_token(payload.refresh_token, expected_type="refresh")
    except jwt.InvalidTokenError as exc:
        raise AppException(
            f"Invalid or expired refresh token: {exc}",
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="INVALID_REFRESH_TOKEN",
        )

    user = (
        db.query(User)
        .options(joinedload(User.role))
        .filter(User.id == decoded.get("sub"), User.is_active.is_(True))
        .first()
    )
    if not user:
        raise AppException("User inactive or not found.", status_code=401, code="USER_INACTIVE")

    revoke_token_jti(decoded.get("jti", ""))
    role_name = user.role.name if user.role else "Sales Representative"
    new_access = create_token(user.id, role_name, token_type="access")
    new_refresh = create_token(user.id, role_name, token_type="refresh")
    return api_response(
        {"access_token": new_access, "refresh_token": new_refresh, "token_type": "bearer"},
        message="Token refreshed successfully.",
    )


@router.post("/logout")
def logout(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if credentials and credentials.credentials:
        try:
            decoded = decode_and_validate_token(credentials.credentials, expected_type="access")
            revoke_token_jti(decoded.get("jti", ""))
        except jwt.InvalidTokenError:
            pass
    record_audit_event(
        db,
        action="USER_LOGOUT",
        entity_type="User",
        entity_id=current_user.id,
        actor=current_user,
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    return api_response(message="Logged out and access token revoked.")


@router.get("/me")
def get_me(current_user: User = Depends(get_current_user)):
    return api_response(serialize_user(current_user), message="Current user retrieved.")


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, current_user.password_hash):
        raise AppException(
            "Current password is incorrect.",
            status_code=status.HTTP_400_BAD_REQUEST,
            code="INVALID_CURRENT_PASSWORD",
        )
    current_user.password_hash = hash_password(payload.new_password)
    record_audit_event(
        db,
        action="PASSWORD_CHANGED",
        entity_type="User",
        entity_id=current_user.id,
        actor=current_user,
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    return api_response(message="Password updated successfully.")
