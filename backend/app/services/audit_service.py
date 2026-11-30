from typing import Any, Dict, Optional
from sqlalchemy.orm import Session

from app.models.iam import User
from app.models.operations import AuditLog, Notification

SENSITIVE_KEYS = {"password", "password_hash", "token", "access_token", "refresh_token", "secret", "jwt"}


def _sanitize_metadata(meta: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    if not meta:
        return {}
    cleaned: Dict[str, Any] = {}
    for k, v in meta.items():
        if any(s in k.lower() for s in SENSITIVE_KEYS):
            continue
        cleaned[k] = v
    return cleaned


def record_audit_event(
    db: Session,
    action: str,
    entity_type: str,
    entity_id: str,
    actor: Optional[User] = None,
    metadata: Optional[Dict[str, Any]] = None,
    correlation_id: Optional[str] = None,
) -> AuditLog:
    entry = AuditLog(
        actor_user_id=actor.id if actor else None,
        actor_email=actor.email if actor else None,
        actor_role=actor.role.name if (actor and actor.role) else None,
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id),
        change_metadata=_sanitize_metadata(metadata),
        correlation_id=correlation_id,
    )
    db.add(entry)
    db.flush()
    return entry


def create_notification(
    db: Session,
    recipient_user_id: str,
    category: str,
    title: str,
    message: str,
    entity_type: Optional[str] = None,
    entity_id: Optional[str] = None,
) -> Notification:
    notif = Notification(
        recipient_user_id=recipient_user_id,
        category=category,
        title=title,
        message=message,
        entity_type=entity_type,
        entity_id=entity_id,
    )
    db.add(notif)
    db.flush()
    return notif
