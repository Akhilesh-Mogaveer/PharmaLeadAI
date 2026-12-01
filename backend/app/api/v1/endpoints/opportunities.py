from typing import Optional
from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_opportunity_service
from app.core.exceptions import AppException
from app.core.permissions import ROLE_ADMIN, ROLE_SALES_MANAGER, get_current_user, require_roles
from app.db.session import get_db
from app.models.crm import Contact, Lead
from app.models.iam import User
from app.models.workflow import Activity, Opportunity, OpportunityStageHistory, Stakeholder
from app.schemas.workflow import (
    OpportunityCreateRequest,
    OpportunityStageChangeRequest,
    OpportunityUpdateRequest,
    StakeholderCreateRequest,
    StakeholderUpdateRequest,
)
from app.services.audit_service import record_audit_event
from app.services.opportunity_service import VALID_STAGES, OpportunityService
from app.utils.responses import api_response

router = APIRouter()


@router.post("", status_code=status.HTTP_201_CREATED)
def create_opportunity(
    payload: OpportunityCreateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    service: OpportunityService = Depends(get_opportunity_service),
):
    correlation_id = getattr(request.state, "request_id", None)
    opp = service.create_opportunity(payload=payload, actor=current_user, correlation_id=correlation_id)
    return api_response(opp, message="Opportunity created successfully.")


@router.get("")
def list_opportunities(
    lead_id: Optional[str] = None,
    organization_id: Optional[str] = None,
    stage: Optional[str] = None,
    assigned_rep_id: Optional[str] = None,
    therapeutic_area: Optional[str] = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _user: User = Depends(get_current_user),
    service: OpportunityService = Depends(get_opportunity_service),
):
    items, total = service.list_opportunities(
        lead_id=lead_id,
        organization_id=organization_id,
        stage=stage,
        assigned_rep_id=assigned_rep_id,
        therapeutic_area=therapeutic_area,
        page=page,
        page_size=page_size,
    )
    return api_response(items, meta={"total": total, "page": page, "page_size": page_size})


@router.get("/{opportunity_id}")
def get_opportunity(
    opportunity_id: str,
    _user: User = Depends(get_current_user),
    service: OpportunityService = Depends(get_opportunity_service),
):
    opp = service.get_opportunity(opportunity_id)
    return api_response(
        {
            "opportunity": opp,
            "stage_history": opp.stage_history,
            "stakeholders": opp.stakeholders,
        }
    )


@router.patch("/{opportunity_id}")
@router.put("/{opportunity_id}")
def update_opportunity(
    opportunity_id: str,
    payload: OpportunityUpdateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    service: OpportunityService = Depends(get_opportunity_service),
):
    correlation_id = getattr(request.state, "request_id", None)
    opp = service.update_opportunity(
        opportunity_id=opportunity_id,
        payload=payload,
        actor=current_user,
        correlation_id=correlation_id,
    )
    return api_response(opp, message="Opportunity updated.")


@router.delete("/{opportunity_id}")
def archive_opportunity(
    opportunity_id: str,
    request: Request,
    current_user: User = Depends(require_roles([ROLE_ADMIN, ROLE_SALES_MANAGER])),
    db: Session = Depends(get_db),
):
    opp = db.query(Opportunity).filter(Opportunity.id == opportunity_id, Opportunity.is_archived.is_(False)).first()
    if not opp:
        raise AppException("Opportunity not found.", status_code=404, code="OPPORTUNITY_NOT_FOUND")
    opp.is_archived = True
    record_audit_event(
        db,
        action="OPPORTUNITY_ARCHIVED",
        entity_type="Opportunity",
        entity_id=opp.id,
        actor=current_user,
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    return api_response({"id": opp.id, "is_archived": True}, message="Opportunity archived.")


@router.post("/{opportunity_id}/stage")
def transition_opportunity_stage(
    opportunity_id: str,
    payload: OpportunityStageChangeRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    service: OpportunityService = Depends(get_opportunity_service),
    db: Session = Depends(get_db),
):
    correlation_id = getattr(request.state, "request_id", None)
    opp = service.get_opportunity(opportunity_id)

    if opp.stage in ("Won", "Lost") and payload.new_stage not in ("Negotiation", opp.stage):
        raise AppException(
            f"Closed opportunity in '{opp.stage}' can only reopen via 'Negotiation'.",
            status_code=400,
            code="INVALID_STAGE_TRANSITION",
        )

    prev = opp.stage
    updated_opp = service.update_stage(
        opportunity_id=opportunity_id,
        payload=payload,
        actor=current_user,
        correlation_id=correlation_id,
    )

    if payload.new_stage == "Won":
        lead = db.query(Lead).filter(Lead.id == opp.lead_id).first()
        if lead:
            lead.status = "Converted"
            db.commit()

    return api_response(updated_opp, message=f"Stage updated from '{prev}' to '{payload.new_stage}'.")


@router.get("/{opportunity_id}/activities")
def list_opportunity_activities(
    opportunity_id: str,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    items = (
        db.query(Activity)
        .filter(Activity.opportunity_id == opportunity_id)
        .order_by(Activity.occurred_at.desc())
        .all()
    )
    return api_response(items, meta={"total": len(items)})


# --- Stakeholder Management (Part F §18) ---

@router.post("/{opportunity_id}/stakeholders", status_code=status.HTTP_201_CREATED)
def add_stakeholder(
    opportunity_id: str,
    payload: StakeholderCreateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    service: OpportunityService = Depends(get_opportunity_service),
):
    correlation_id = getattr(request.state, "request_id", None)
    payload.opportunity_id = opportunity_id
    sh = service.add_stakeholder(payload=payload, actor=current_user, correlation_id=correlation_id)
    return api_response(sh, message="Stakeholder linked to opportunity.")


@router.get("/{opportunity_id}/stakeholders")
def list_stakeholders(
    opportunity_id: str,
    _user: User = Depends(get_current_user),
    service: OpportunityService = Depends(get_opportunity_service),
):
    items = service.list_stakeholders(opportunity_id)
    return api_response(items, meta={"total": len(items)})


@router.patch("/stakeholders/{stakeholder_id}")
def update_stakeholder(
    stakeholder_id: str,
    payload: StakeholderUpdateRequest,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sh = db.query(Stakeholder).filter(Stakeholder.id == stakeholder_id).first()
    if not sh:
        raise AppException("Stakeholder not found.", status_code=404, code="STAKEHOLDER_NOT_FOUND")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(sh, k, v)
    db.commit()
    db.refresh(sh)
    return api_response(sh, message="Stakeholder updated.")


@router.delete("/stakeholders/{stakeholder_id}")
def remove_stakeholder(
    stakeholder_id: str,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sh = db.query(Stakeholder).filter(Stakeholder.id == stakeholder_id).first()
    if not sh:
        raise AppException("Stakeholder not found.", status_code=404, code="STAKEHOLDER_NOT_FOUND")
    db.delete(sh)
    db.commit()
    return api_response({"id": stakeholder_id}, message="Stakeholder removed.")
