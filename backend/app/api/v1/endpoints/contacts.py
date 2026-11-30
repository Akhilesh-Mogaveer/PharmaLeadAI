from typing import Optional
from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from app.core.exceptions import AppException
from app.core.permissions import get_current_user
from app.db.session import get_db
from app.models.crm import Contact, Organization
from app.models.iam import User
from app.models.operations import ConsentRecord
from app.schemas.crm import ContactCreate, ContactUpdate
from app.services.audit_service import record_audit_event
from app.utils.responses import api_response

router = APIRouter()


@router.post("", status_code=status.HTTP_201_CREATED)
def create_contact(
    payload: ContactCreate,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    org = db.query(Organization).filter(Organization.id == payload.organization_id).first()
    if not org:
        raise AppException(
            "Referenced organization does not exist.",
            status_code=status.HTTP_404_NOT_FOUND,
            code="ORGANIZATION_NOT_FOUND",
        )
    existing = (
        db.query(Contact)
        .filter(
            Contact.organization_id == payload.organization_id,
            Contact.email == payload.email.lower(),
        )
        .first()
    )
    if existing:
        raise AppException(
            "Contact with this email already exists for the specified organization.",
            status_code=status.HTTP_409_CONFLICT,
            code="DUPLICATE_CONTACT",
        )
    data = payload.model_dump()
    data["email"] = payload.email.lower()
    contact = Contact(**data)
    db.add(contact)
    db.flush()

    consent = ConsentRecord(
        contact_id=contact.id,
        purpose="Scientific & Commercial Updates",
        channel=contact.preferred_channel,
        consent_status=contact.consent_status,
        source_method="Contact Onboarding API",
        recorded_by_id=current_user.id,
    )
    db.add(consent)

    record_audit_event(
        db,
        action="CONTACT_CREATED",
        entity_type="Contact",
        entity_id=contact.id,
        actor=current_user,
        metadata={"organization_id": org.id, "consent_status": contact.consent_status},
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    db.refresh(contact)
    return api_response(contact, message="Contact created and linked to organization.")


@router.get("")
def list_contacts(
    organization_id: Optional[str] = None,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Contact)
    if organization_id:
        q = q.filter(Contact.organization_id == organization_id)
    items = q.order_by(Contact.created_at.desc()).all()
    return api_response(items, meta={"total": len(items)})


@router.get("/{contact_id}")
def get_contact(
    contact_id: str,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    contact = db.query(Contact).filter(Contact.id == contact_id).first()
    if not contact:
        raise AppException("Contact not found.", status_code=404, code="CONTACT_NOT_FOUND")
    return api_response(contact)


@router.patch("/{contact_id}")
def update_contact(
    contact_id: str,
    payload: ContactUpdate,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    contact = db.query(Contact).filter(Contact.id == contact_id).first()
    if not contact:
        raise AppException("Contact not found.", status_code=404, code="CONTACT_NOT_FOUND")
    updates = payload.model_dump(exclude_unset=True)
    if "email" in updates and updates["email"]:
        updates["email"] = updates["email"].lower()
    for k, v in updates.items():
        setattr(contact, k, v)
    record_audit_event(
        db,
        action="CONTACT_UPDATED",
        entity_type="Contact",
        entity_id=contact.id,
        actor=current_user,
        metadata={"updated_fields": list(updates.keys())},
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    db.refresh(contact)
    return api_response(contact, message="Contact updated successfully.")
