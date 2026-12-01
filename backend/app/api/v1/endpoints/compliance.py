from typing import Optional
from fastapi import APIRouter, Depends, Query, Request, status

from app.api.deps import get_compliance_service
from app.core.permissions import ROLE_ADMIN, ROLE_SALES_MANAGER, get_current_user, require_roles
from app.models.iam import User
from app.schemas.operations import (
    ApprovedContentCreateRequest,
    ApprovedContentReviewRequest,
    ConsentCreateRequest,
)
from app.services.compliance_service import ComplianceService
from app.utils.responses import api_response

router = APIRouter()


@router.post("/consents", status_code=status.HTTP_201_CREATED)
def record_consent(
    payload: ConsentCreateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    service: ComplianceService = Depends(get_compliance_service),
):
    correlation_id = getattr(request.state, "request_id", None)
    rec = service.record_consent(payload=payload, actor=current_user, correlation_id=correlation_id)
    return api_response(rec, message="Consent event stored in historical ledger.")


@router.get("/consents")
def list_consents(
    contact_id: Optional[str] = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _user: User = Depends(get_current_user),
    service: ComplianceService = Depends(get_compliance_service),
):
    items, total = service.list_consents(contact_id=contact_id, page=page, page_size=page_size)
    return api_response(items, meta={"total": total, "page": page, "page_size": page_size})


@router.post("/approved-content", status_code=status.HTTP_201_CREATED)
def submit_content_for_compliance(
    payload: ApprovedContentCreateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    service: ComplianceService = Depends(get_compliance_service),
):
    correlation_id = getattr(request.state, "request_id", None)
    content = service.submit_approved_content(payload=payload, actor=current_user, correlation_id=correlation_id)
    return api_response(content, message="Content submitted to governance review queue.")


@router.get("/approved-content")
def list_approved_content(
    status_filter: Optional[str] = None,
    lead_id: Optional[str] = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _user: User = Depends(get_current_user),
    service: ComplianceService = Depends(get_compliance_service),
):
    items, total = service.list_approved_content(
        status_filter=status_filter,
        lead_id=lead_id,
        page=page,
        page_size=page_size,
    )
    return api_response(items, meta={"total": total, "page": page, "page_size": page_size})


@router.patch("/approved-content/{content_id}/review")
def review_approved_content(
    content_id: str,
    payload: ApprovedContentReviewRequest,
    request: Request,
    current_user: User = Depends(require_roles([ROLE_ADMIN, ROLE_SALES_MANAGER])),
    service: ComplianceService = Depends(get_compliance_service),
):
    correlation_id = getattr(request.state, "request_id", None)
    content = service.review_approved_content(
        content_id=content_id,
        payload=payload,
        actor=current_user,
        correlation_id=correlation_id,
    )
    return api_response(content, message="Compliance review decision recorded.")
