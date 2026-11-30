from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from app.core.exceptions import AppException
from app.core.permissions import get_current_user
from app.db.session import get_db
from app.models.iam import User
from app.models.workflow import Task
from app.schemas.workflow import TaskCreateRequest, TaskUpdateRequest
from app.services.audit_service import create_notification, record_audit_event
from app.utils.responses import api_response

router = APIRouter()


@router.post("", status_code=status.HTTP_201_CREATED)
def create_task(
    payload: TaskCreateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    target_user_id = payload.assigned_user_id or current_user.id
    task = Task(
        title=payload.title,
        task_type=payload.task_type,
        priority=payload.priority,
        due_date=payload.due_date,
        lead_id=payload.lead_id,
        opportunity_id=payload.opportunity_id,
        assigned_rep_id=payload.assigned_rep_id,
        assigned_user_id=target_user_id,
        notes=payload.notes,
        status="Pending",
    )
    db.add(task)
    db.flush()

    create_notification(
        db,
        recipient_user_id=target_user_id,
        category="Task Reminder",
        title=f"Follow-up Task Assigned: {task.title}",
        message=f"Due date: {task.due_date} (Priority: {task.priority})",
        entity_type="Task",
        entity_id=task.id,
    )
    record_audit_event(
        db,
        action="TASK_CREATED",
        entity_type="Task",
        entity_id=task.id,
        actor=current_user,
        metadata={"due_date": task.due_date, "priority": task.priority},
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    db.refresh(task)
    return api_response(task, message="Task created and notification queued.")


@router.get("")
def list_tasks(
    status_filter: Optional[str] = None,
    priority: Optional[str] = None,
    opportunity_id: Optional[str] = None,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Task)
    if status_filter:
        q = q.filter(Task.status == status_filter)
    if priority:
        q = q.filter(Task.priority == priority)
    if opportunity_id:
        q = q.filter(Task.opportunity_id == opportunity_id)
    items = q.order_by(Task.due_date.asc()).all()
    return api_response(items, meta={"total": len(items)})


@router.patch("/{task_id}")
def update_task(
    task_id: str,
    payload: TaskUpdateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise AppException("Task not found.", status_code=404, code="TASK_NOT_FOUND")
    updates = payload.model_dump(exclude_unset=True)
    for k, v in updates.items():
        setattr(task, k, v)
    record_audit_event(
        db,
        action="TASK_UPDATED",
        entity_type="Task",
        entity_id=task.id,
        actor=current_user,
        metadata={"updated_fields": list(updates.keys())},
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    db.refresh(task)
    return api_response(task, message="Task updated.")


@router.post("/{task_id}/complete")
def complete_task(
    task_id: str,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise AppException("Task not found.", status_code=404, code="TASK_NOT_FOUND")
    task.status = "Completed"
    task.completed_at = datetime.now(timezone.utc)
    record_audit_event(
        db,
        action="TASK_COMPLETED",
        entity_type="Task",
        entity_id=task.id,
        actor=current_user,
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    db.refresh(task)
    return api_response(task, message="Task marked completed.")
