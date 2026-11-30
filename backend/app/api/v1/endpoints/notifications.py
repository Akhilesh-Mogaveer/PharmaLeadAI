from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.exceptions import AppException
from app.core.permissions import get_current_user
from app.db.session import get_db
from app.models.iam import User
from app.models.operations import Notification
from app.utils.responses import api_response

router = APIRouter()


@router.get("")
def list_notifications(
    unread_only: Optional[bool] = False,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Notification).filter(Notification.recipient_user_id == current_user.id)
    if unread_only:
        q = q.filter(Notification.is_read.is_(False))
    items = q.order_by(Notification.created_at.desc()).all()
    unread_count = (
        db.query(Notification)
        .filter(Notification.recipient_user_id == current_user.id, Notification.is_read.is_(False))
        .count()
    )
    return api_response(items, meta={"total": len(items), "unread_count": unread_count})


@router.patch("/{notification_id}/read")
def mark_notification_read(
    notification_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    notif = (
        db.query(Notification)
        .filter(
            Notification.id == notification_id,
            Notification.recipient_user_id == current_user.id,
        )
        .first()
    )
    if not notif:
        raise AppException("Notification not found.", status_code=404, code="NOTIFICATION_NOT_FOUND")
    notif.is_read = True
    notif.read_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(notif)
    return api_response(notif, message="Notification marked as read.")


@router.post("/read-all")
def mark_all_notifications_read(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    updated = (
        db.query(Notification)
        .filter(Notification.recipient_user_id == current_user.id, Notification.is_read.is_(False))
        .update({"is_read": True, "read_at": now}, synchronize_session=False)
    )
    db.commit()
    return api_response({"marked_read_count": updated}, message="All notifications marked as read.")
