from typing import Optional
import uuid
from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import AppException
from app.core.permissions import ROLE_ADMIN, ROLE_SALES_MANAGER, get_current_user, require_roles
from app.db.session import get_db
from app.models.crm import Contact, Lead, Organization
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
from app.utils.responses import api_response

router = APIRouter()

VALID_STAGES = {
    "New",
    "Qualified",
    "Assigned",
    "Contacted",
    "Meeting Scheduled",
    "Negotiation",
    "Won",
    "Lost",
}


@router.post("", status_code=status.HTTP_201_CREATED)
def create_opportunity(
    payload: OpportunityCreateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.stage not in VALID_STAGES:
        raise AppException(f"Invalid stage '{payload.stage}'.", status_code=400, code="INVALID_STAGE")

    lead = db.query(Lead).filter(Lead.id == payload.lead_id).first()
    if not lead:
        raise AppException("Lead not found.", status_code=404, code="LEAD_NOT_FOUND")
    org = db.query(Organization).filter(Organization.id == payload.organization_id).first()
    if not org:
        raise AppException("Organization not found.", status_code=404, code="ORGANIZATION_NOT_FOUND")

    code = f"OPP-{301 + db.query(Opportunity).count()}-{uuid.uuid4().hex[:4].upper()}"
    opp = Opportunity(opportunity_code=code, **payload.model_dump())
    db.add(opp)
    db.flush()

    db.add(
        OpportunityStageHistory(
            opportunity_id=opp.id,
            previous_stage=None,
            new_stage=opp.stage,
            changed_by_id=current_user.id,
            note="Opportunity initialized",
        )
    )
    record_audit_event(
        db,
        action="OPPORTUNITY_CREATED",
        entity_type="Opportunity",
        entity_id=opp.id,
        actor=current_user,
        metadata={"lead_id": opp.lead_id, "stage": opp.stage},
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    db.refresh(opp)
    return api_response(opp, message="Opportunity created successfully.")


@router.get("")
def list_opportunities(
    stage: Optional[str] = None,
    therapeutic_area: Optional[str] = None,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Opportunity).filter(Opportunity.is_archived.is_(False))
    if stage:
        q = q.filter(Opportunity.stage == stage)
    if therapeutic_area:
        q = q.filter(Opportunity.therapeutic_area == therapeutic_area)
    items = q.order_by(Opportunity.created_at.desc()).all()
    return api_response(items, meta={"total": len(items)})


@router.get("/{opportunity_id}")
def get_opportunity(
    opportunity_id: str,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    opp = (
        db.query(Opportunity)
        .options(joinedload(Opportunity.stage_history), joinedload(Opportunity.stakeholders))
        .filter(Opportunity.id == opportunity_id, Opportunity.is_archived.is_(False))
        .first()
    )
    if not opp:
        raise AppException("Opportunity not found.", status_code=404, code="OPPORTUNITY_NOT_FOUND")
    return api_response(
        {
            "opportunity": opp,
            "stage_history": opp.stage_history,
            "stakeholders": opp.stakeholders,
        }
    )


@router.patch("/{opportunity_id}")
def update_opportunity(
    opportunity_id: str,
    payload: OpportunityUpdateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    opp = db.query(Opportunity).filter(Opportunity.id == opportunity_id, Opportunity.is_archived.is_(False)).first()
    if not opp:
        raise AppException("Opportunity not found.", status_code=404, code="OPPORTUNITY_NOT_FOUND")
    updates = payload.model_dump(exclude_unset=True)
    for k, v in updates.items():
        setattr(opp, k, v)
    record_audit_event(
        db,
        action="OPPORTUNITY_UPDATED",
        entity_type="Opportunity",
        entity_id=opp.id,
        actor=current_user,
        metadata={"updated_fields": list(updates.keys())},
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    db.refresh(opp)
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
    db: Session = Depends(get_db),
):
    if payload.new_stage not in VALID_STAGES:
        raise AppException(
            f"Unsupported stage '{payload.new_stage}'. Allowed: {', '.join(sorted(VALID_STAGES))}",
            status_code=400,
            code="INVALID_STAGE",
        )
    opp = db.query(Opportunity).filter(Opportunity.id == opportunity_id, Opportunity.is_archived.is_(False)).first()
    if not opp:
        raise AppException("Opportunity not found.", status_code=404, code="OPPORTUNITY_NOT_FOUND")

    if opp.stage in ("Won", "Lost") and payload.new_stage not in ("Negotiation", opp.stage):
        raise AppException(
            f"Closed opportunity in '{opp.stage}' can only reopen via 'Negotiation'.",
            status_code=400,
            code="INVALID_STAGE_TRANSITION",
        )

    prev = opp.stage
    opp.stage = payload.new_stage
    if payload.new_stage == "Won":
        lead = db.query(Lead).filter(Lead.id == opp.lead_id).first()
        if lead:
            lead.status = "Converted"

    db.add(
        OpportunityStageHistory(
            opportunity_id=opp.id,
            previous_stage=prev,
            new_stage=payload.new_stage,
            changed_by_id=current_user.id,
            note=payload.note,
        )
    )
    record_audit_event(
        db,
        action="OPPORTUNITY_STAGE_CHANGED",
        entity_type="Opportunity",
        entity_id=opp.id,
        actor=current_user,
        metadata={"previous_stage": prev, "new_stage": payload.new_stage},
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    db.refresh(opp)
    return api_response(opp, message=f"Stage updated from '{prev}' to '{payload.new_stage}'.")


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
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    opp = db.query(Opportunity).filter(Opportunity.id == opportunity_id).first()
    if not opp:
        raise AppException("Opportunity not found.", status_code=404, code="OPPORTUNITY_NOT_FOUND")
    contact = db.query(Contact).filter(Contact.id == payload.contact_id).first()
    if not contact or contact.organization_id != payload.organization_id:
        raise AppException(
            "Contact does not belong to the specified organization.",
            status_code=400,
            code="INVALID_STAKEHOLDER_CONTACT",
        )
    sh = Stakeholder(
        opportunity_id=opportunity_id,
        organization_id=payload.organization_id,
        contact_id=payload.contact_id,
        stakeholder_role=payload.stakeholder_role,
        influence_level=payload.influence_level,
        notes=payload.notes,
    )
    db.add(sh)
    db.commit()
    db.refresh(sh)
    return api_response(sh, message="Stakeholder linked to opportunity.")


@router.get("/{opportunity_id}/stakeholders")
def list_stakeholders(
    opportunity_id: str,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    items = db.query(Stakeholder).filter(Stakeholder.opportunity_id == opportunity_id).all()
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
