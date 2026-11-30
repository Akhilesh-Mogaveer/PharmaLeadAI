from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from app.core.exceptions import AppException
from app.core.permissions import ROLE_ADMIN, ROLE_SALES_MANAGER, get_current_user, require_roles
from app.db.session import get_db
from app.models.crm import Contact
from app.models.iam import User
from app.models.operations import ApprovedContent, ConsentRecord
from app.schemas.operations import (
    ApprovedContentCreateRequest,
    ApprovedContentReviewRequest,
    ConsentCreateRequest,
)
from app.services.audit_service import record_audit_event
from app.utils.responses import api_response

router = APIRouter()


@router.post("/consents", status_code=status.HTTP_201_CREATED)
def record_consent(
    payload: ConsentCreateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    contact = db.query(Contact).filter(Contact.id == payload.contact_id).first()
    if not contact:
        raise AppException("Contact not found.", status_code=404, code="CONTACT_NOT_FOUND")

    rec = ConsentRecord(recorded_by_id=current_user.id, **payload.model_dump())
    db.add(rec)
    contact.consent_status = payload.consent_status
    contact.preferred_channel = payload.channel
    db.flush()

    record_audit_event(
        db,
        action="CONSENT_RECORDED",
        entity_type="ConsentRecord",
        entity_id=rec.id,
        actor=current_user,
        metadata={"contact_id": contact.id, "consent_status": rec.consent_status},
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    db.refresh(rec)
    return api_response(rec, message="Consent event stored in historical ledger.")


@router.get("/consents")
def list_consents(
    contact_id: Optional[str] = None,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(ConsentRecord)
    if contact_id:
        q = q.filter(ConsentRecord.contact_id == contact_id)
    items = q.order_by(ConsentRecord.created_at.desc()).all()
    return api_response(items, meta={"total": len(items)})


@router.post("/approved-content", status_code=status.HTTP_201_CREATED)
def submit_content_for_compliance(
    payload: ApprovedContentCreateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    flagged = bool(payload.compliance_flags) or "100% guarantee" in payload.body.lower()
    initial_status = "Blocked - Pending Review" if flagged else "Pending Review"
    flags = dict(payload.compliance_flags)
    if "100% guarantee" in payload.body.lower():
        flags["auto_gate_rule"] = "Unqualified superlative clinical guarantee detected"

    content = ApprovedContent(
        lead_id=payload.lead_id,
        content_type=payload.content_type,
        subject=payload.subject,
        body=payload.body,
        status=initial_status,
        compliance_flags=flags,
        created_by_id=current_user.id,
    )
    db.add(content)
    db.flush()

    record_audit_event(
        db,
        action="CONTENT_SUBMITTED_FOR_COMPLIANCE",
        entity_type="ApprovedContent",
        entity_id=content.id,
        actor=current_user,
        metadata={"status": initial_status},
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    db.refresh(content)
    return api_response(content, message="Content submitted to governance review queue.")


@router.get("/approved-content")
def list_approved_content(
    status_filter: Optional[str] = None,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(ApprovedContent)
    if status_filter:
        q = q.filter(ApprovedContent.status == status_filter)
    items = q.order_by(ApprovedContent.created_at.desc()).all()
    return api_response(items, meta={"total": len(items)})


@router.patch("/approved-content/{content_id}/review")
def review_approved_content(
    content_id: str,
    payload: ApprovedContentReviewRequest,
    request: Request,
    current_user: User = Depends(require_roles([ROLE_ADMIN, ROLE_SALES_MANAGER])),
    db: Session = Depends(get_db),
):
    content = db.query(ApprovedContent).filter(ApprovedContent.id == content_id).first()
    if not content:
        raise AppException("Content item not found.", status_code=404, code="CONTENT_NOT_FOUND")
    if payload.body is not None:
        content.body = payload.body
    content.status = payload.status
    content.review_notes = payload.review_notes
    content.reviewed_by_id = current_user.id
    content.reviewed_at = datetime.now(timezone.utc)

    record_audit_event(
        db,
        action=f"CONTENT_REVIEW_{payload.status.upper()}",
        entity_type="ApprovedContent",
        entity_id=content.id,
        actor=current_user,
        metadata={"status": payload.status},
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    db.refresh(content)
    return api_response(content, message="Compliance review decision recorded.")
