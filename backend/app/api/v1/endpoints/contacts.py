from typing import Optional
from fastapi import APIRouter, Depends, Query, Request, status

from app.api.deps import get_contact_service
from app.core.permissions import get_current_user
from app.models.iam import User
from app.schemas.crm import ContactCreate, ContactUpdate
from app.services.contact_service import ContactService
from app.utils.responses import api_response

router = APIRouter()


@router.post("", status_code=status.HTTP_201_CREATED)
def create_contact(
    payload: ContactCreate,
    request: Request,
    current_user: User = Depends(get_current_user),
    service: ContactService = Depends(get_contact_service),
):
    correlation_id = getattr(request.state, "request_id", None)
    contact = service.create_contact(payload=payload, actor=current_user, correlation_id=correlation_id)
    return api_response(contact, message="Contact created and linked to organization.")


@router.get("")
def list_contacts(
    organization_id: Optional[str] = None,
    search: Optional[str] = None,
    consent_status: Optional[str] = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _user: User = Depends(get_current_user),
    service: ContactService = Depends(get_contact_service),
):
    items, total = service.list_contacts(
        organization_id=organization_id,
        search=search,
        consent_status=consent_status,
        page=page,
        page_size=page_size,
    )
    return api_response(items, meta={"total": total, "page": page, "page_size": page_size})


@router.get("/{contact_id}")
def get_contact(
    contact_id: str,
    _user: User = Depends(get_current_user),
    service: ContactService = Depends(get_contact_service),
):
    contact = service.get_contact(contact_id)
    return api_response(contact)


@router.patch("/{contact_id}")
@router.put("/{contact_id}")
def update_contact(
    contact_id: str,
    payload: ContactUpdate,
    request: Request,
    current_user: User = Depends(get_current_user),
    service: ContactService = Depends(get_contact_service),
):
    correlation_id = getattr(request.state, "request_id", None)
    contact = service.update_contact(
        contact_id=contact_id,
        payload=payload,
        actor=current_user,
        correlation_id=correlation_id,
    )
    return api_response(contact, message="Contact updated successfully.")
