from typing import Optional
from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from app.core.exceptions import AppException
from app.core.permissions import get_current_user
from app.db.session import get_db
from app.models.crm import Organization
from app.models.iam import User
from app.schemas.crm import OrganizationCreate, OrganizationUpdate
from app.services.audit_service import record_audit_event
from app.utils.responses import api_response

router = APIRouter()


@router.post("", status_code=status.HTTP_201_CREATED)
def create_organization(
    payload: OrganizationCreate,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.registration_number:
        dup = (
            db.query(Organization)
            .filter(Organization.registration_number == payload.registration_number)
            .first()
        )
        if dup:
            raise AppException(
                f"Organization registration_number '{payload.registration_number}' already exists.",
                status_code=status.HTTP_409_CONFLICT,
                code="DUPLICATE_REGISTRATION_NUMBER",
            )
    org = Organization(**payload.model_dump())
    db.add(org)
    db.flush()
    record_audit_event(
        db,
        action="ORGANIZATION_CREATED",
        entity_type="Organization",
        entity_id=org.id,
        actor=current_user,
        metadata={"name": org.name, "city": org.city},
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    db.refresh(org)
    return api_response(org, message="Organization created successfully.")


@router.get("")
def list_organizations(
    city: Optional[str] = None,
    entity_type: Optional[str] = None,
    search: Optional[str] = None,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Organization)
    if city:
        q = q.filter(Organization.city.ilike(f"%{city}%"))
    if entity_type:
        q = q.filter(Organization.entity_type == entity_type)
    if search:
        q = q.filter(Organization.name.ilike(f"%{search}%"))
    items = q.order_by(Organization.created_at.desc()).all()
    return api_response(items, meta={"total": len(items)})


@router.get("/{organization_id}")
def get_organization(
    organization_id: str,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    org = db.query(Organization).filter(Organization.id == organization_id).first()
    if not org:
        raise AppException("Organization not found.", status_code=404, code="ORGANIZATION_NOT_FOUND")
    return api_response(org)


@router.patch("/{organization_id}")
def update_organization(
    organization_id: str,
    payload: OrganizationUpdate,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    org = db.query(Organization).filter(Organization.id == organization_id).first()
    if not org:
        raise AppException("Organization not found.", status_code=404, code="ORGANIZATION_NOT_FOUND")
    updates = payload.model_dump(exclude_unset=True)
    for k, v in updates.items():
        setattr(org, k, v)
    record_audit_event(
        db,
        action="ORGANIZATION_UPDATED",
        entity_type="Organization",
        entity_id=org.id,
        actor=current_user,
        metadata={"updated_fields": list(updates.keys())},
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    db.refresh(org)
    return api_response(org, message="Organization updated successfully.")
