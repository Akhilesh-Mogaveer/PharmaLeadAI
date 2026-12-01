from typing import Optional
from fastapi import APIRouter, Depends, Query, Request, status

from app.api.deps import get_organization_service
from app.core.permissions import get_current_user
from app.models.iam import User
from app.schemas.crm import OrganizationCreate, OrganizationUpdate
from app.services.organization_service import OrganizationService
from app.utils.responses import api_response

router = APIRouter()


@router.post("", status_code=status.HTTP_201_CREATED)
def create_organization(
    payload: OrganizationCreate,
    request: Request,
    current_user: User = Depends(get_current_user),
    service: OrganizationService = Depends(get_organization_service),
):
    correlation_id = getattr(request.state, "request_id", None)
    org = service.create_organization(payload=payload, actor=current_user, correlation_id=correlation_id)
    return api_response(org, message="Organization created successfully.")


@router.get("")
def list_organizations(
    city: Optional[str] = None,
    entity_type: Optional[str] = None,
    search: Optional[str] = None,
    parent_organization_id: Optional[str] = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _user: User = Depends(get_current_user),
    service: OrganizationService = Depends(get_organization_service),
):
    items, total = service.list_organizations(
        city=city,
        entity_type=entity_type,
        search=search,
        parent_organization_id=parent_organization_id,
        page=page,
        page_size=page_size,
    )
    return api_response(items, meta={"total": total, "page": page, "page_size": page_size})


@router.get("/{organization_id}")
def get_organization(
    organization_id: str,
    _user: User = Depends(get_current_user),
    service: OrganizationService = Depends(get_organization_service),
):
    org = service.get_organization(organization_id)
    return api_response(org)


@router.patch("/{organization_id}")
@router.put("/{organization_id}")
def update_organization(
    organization_id: str,
    payload: OrganizationUpdate,
    request: Request,
    current_user: User = Depends(get_current_user),
    service: OrganizationService = Depends(get_organization_service),
):
    correlation_id = getattr(request.state, "request_id", None)
    org = service.update_organization(
        organization_id=organization_id,
        payload=payload,
        actor=current_user,
        correlation_id=correlation_id,
    )
    return api_response(org, message="Organization updated successfully.")
