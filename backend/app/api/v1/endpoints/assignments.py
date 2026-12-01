from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import AppException
from app.core.permissions import (
    ROLE_ADMIN,
    ROLE_BD_MANAGER,
    ROLE_SALES_MANAGER,
    get_current_user,
    require_roles,
)
from app.db.session import get_db
from app.models.crm import Lead
from app.models.iam import User
from app.models.workflow import Assignment

from app.schemas.workflow import (
    AssignmentConflictAuditResponse,
    AssignmentCreateRequest,
    AssignmentDecisionRequest,
    AssignmentOptimizeRequest,
    AssignmentOptimizeResponse,
    AssignmentReassignRequest,
    AssignmentRecommendRequest,
    AssignmentRecommendationResponse,
    AssignmentUpdateRequest,
)
from app.services.assignment_adapter import check_lead_completeness_and_quarantine
from app.services.assignment_service import (
    approve_assignment_record,
    create_assignment_record,
    evaluate_candidates_for_lead,
    get_assignment_conflicts_and_fairness,
    run_batch_assignment_optimization,
)
from app.services.audit_service import record_audit_event
from app.utils.responses import api_response

router = APIRouter()


@router.post("/recommend")
def recommend_assignments(
    payload: AssignmentRecommendRequest,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lead = (
        db.query(Lead)
        .options(joinedload(Lead.organization))
        .filter(Lead.id == payload.lead_id, Lead.is_archived.is_(False))
        .first()
    )
    if not lead:
        raise AppException("Lead not found.", status_code=404, code="LEAD_NOT_FOUND")

    weights_dict = payload.weights.model_dump() if payload.weights else None
    incomplete_reasons = check_lead_completeness_and_quarantine(lead)
    candidates = evaluate_candidates_for_lead(
        db,
        lead,
        weights=weights_dict,
        strict_territory=payload.strict_territory,
        require_product_match=payload.require_product_match,
    )
    top = next((c for c in candidates if c["eligible"]), None)
    infeasible = top is None
    if incomplete_reasons:
        infeasibility_reason = "; ".join(incomplete_reasons)
    elif infeasible:
        infeasibility_reason = (
            "No eligible sales representative satisfies territory, capacity, "
            "availability, and product/customer constraints."
        )
    else:
        infeasibility_reason = None

    strategy = (
        candidates[0].get("source_service", "assignment_analytics.assignment.assignment_engine")
        if candidates
        else "assignment_analytics.assignment.assignment_engine"
    )
    evaluated_at = datetime.now(timezone.utc)
    AssignmentRecommendationResponse.model_validate(
        {
            "lead_id": lead.id,
            "recommended_representative": top,
            "ranked_candidates": candidates,
            "optimization_strategy": strategy,
            "evaluated_at": evaluated_at,
            "infeasible": infeasible,
            "infeasibility_reason": infeasibility_reason,
            "incomplete_reasons": incomplete_reasons,
        }
    )
    return api_response(
        {
            "lead_id": lead.id,
            "recommended_representative": top,
            "ranked_candidates": candidates,
            "optimization_strategy": strategy,
            "evaluated_at": evaluated_at.isoformat(),
            "infeasible": infeasible,
            "infeasibility_reason": infeasibility_reason,
            "incomplete_reasons": incomplete_reasons,
        },
        message=(
            "No eligible assignment recommendation found (infeasible)."
            if infeasible
            else "Assignment recommendations generated."
        ),
    )


@router.post("/optimize")
def optimize_assignments(
    payload: AssignmentOptimizeRequest,
    request: Request,
    current_user: User = Depends(require_roles([ROLE_ADMIN, ROLE_SALES_MANAGER, ROLE_BD_MANAGER])),
    db: Session = Depends(get_db),
):
    weights_dict = payload.weights.model_dump() if payload.weights else None
    result = run_batch_assignment_optimization(
        db=db,
        actor=current_user,
        lead_ids=payload.lead_ids,
        weights=weights_dict,
        prioritize_high_priority=payload.prioritize_high_priority,
        strict_territory=payload.strict_territory,
        require_product_match=payload.require_product_match,
        force_fallback=payload.force_fallback,
        persist_recommendations=payload.persist_recommendations,
        auto_approve=payload.auto_approve,
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    AssignmentOptimizeResponse.model_validate(result)
    return api_response(
        result,
        message=f"Batch assignment optimization finished ({result['optimization_status']}).",
    )


@router.get("/conflicts")
def list_assignment_conflicts_and_fairness(
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    result = get_assignment_conflicts_and_fairness(db)
    AssignmentConflictAuditResponse.model_validate(result)
    return api_response(result, message="Assignment conflict & fairness audit completed.")


@router.post("", status_code=status.HTTP_201_CREATED)
def create_assignment(
    payload: AssignmentCreateRequest,
    request: Request,
    current_user: User = Depends(require_roles([ROLE_ADMIN, ROLE_SALES_MANAGER, ROLE_BD_MANAGER])),
    db: Session = Depends(get_db),
):
    lead = (
        db.query(Lead)
        .options(joinedload(Lead.organization))
        .filter(Lead.id == payload.lead_id, Lead.is_archived.is_(False))
        .first()
    )
    if not lead:
        raise AppException("Lead not found.", status_code=404, code="LEAD_NOT_FOUND")

    assignment = create_assignment_record(
        db=db,
        lead=lead,
        representative_id=payload.representative_id,
        actor=current_user,
        allow_override=payload.allow_override,
        override_reason=payload.override_reason,
        auto_approve=payload.auto_approve,
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    db.refresh(assignment)
    return api_response(assignment, message="Assignment record created.")


@router.get("")
def list_assignments(
    lead_id: Optional[str] = None,
    assignment_status: Optional[str] = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Assignment)
    if lead_id:
        q = q.filter(Assignment.lead_id == lead_id)
    if assignment_status:
        q = q.filter(Assignment.assignment_status == assignment_status)
    total = q.count()
    items = (
        q.order_by(Assignment.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return api_response(items, meta={"total": total, "page": page, "page_size": page_size})


@router.get("/{assignment_id}")
def get_assignment(
    assignment_id: str,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = db.query(Assignment).filter(Assignment.id == assignment_id).first()
    if not item:
        raise AppException("Assignment not found.", status_code=404, code="ASSIGNMENT_NOT_FOUND")
    return api_response(item)


@router.patch("/{assignment_id}")
def update_assignment(
    assignment_id: str,
    payload: AssignmentUpdateRequest,
    request: Request,
    current_user: User = Depends(require_roles([ROLE_ADMIN, ROLE_SALES_MANAGER])),
    db: Session = Depends(get_db),
):
    item = db.query(Assignment).filter(Assignment.id == assignment_id).first()
    if not item:
        raise AppException("Assignment not found.", status_code=404, code="ASSIGNMENT_NOT_FOUND")
    updates = payload.model_dump(exclude_unset=True)
    for k, v in updates.items():
        setattr(item, k, v)
    record_audit_event(
        db,
        action="ASSIGNMENT_UPDATED",
        entity_type="Assignment",
        entity_id=item.id,
        actor=current_user,
        metadata={"updated_fields": list(updates.keys())},
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    db.refresh(item)
    return api_response(item, message="Assignment updated.")


@router.post("/{assignment_id}/approve")
def approve_assignment(
    assignment_id: str,
    request: Request,
    current_user: User = Depends(require_roles([ROLE_ADMIN, ROLE_SALES_MANAGER])),
    db: Session = Depends(get_db),
):
    item = db.query(Assignment).filter(Assignment.id == assignment_id).first()
    if not item:
        raise AppException("Assignment not found.", status_code=404, code="ASSIGNMENT_NOT_FOUND")
    approve_assignment_record(
        db=db,
        assignment=item,
        actor=current_user,
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    db.refresh(item)
    return api_response(item, message="Assignment approved and representative notified.")


@router.post("/{assignment_id}/reject")
def reject_assignment(
    assignment_id: str,
    payload: AssignmentDecisionRequest,
    request: Request,
    current_user: User = Depends(require_roles([ROLE_ADMIN, ROLE_SALES_MANAGER])),
    db: Session = Depends(get_db),
):
    item = db.query(Assignment).filter(Assignment.id == assignment_id).first()
    if not item:
        raise AppException("Assignment not found.", status_code=404, code="ASSIGNMENT_NOT_FOUND")
    item.assignment_status = "Rejected"
    item.decided_at = datetime.now(timezone.utc)
    if payload.reason:
        item.override_reason = payload.reason
    record_audit_event(
        db,
        action="ASSIGNMENT_REJECTED",
        entity_type="Assignment",
        entity_id=item.id,
        actor=current_user,
        metadata={"reason": payload.reason},
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    db.refresh(item)
    return api_response(item, message="Assignment rejected.")


@router.post("/{assignment_id}/reassign")
def reassign_lead(
    assignment_id: str,
    payload: AssignmentReassignRequest,
    request: Request,
    current_user: User = Depends(require_roles([ROLE_ADMIN, ROLE_SALES_MANAGER])),
    db: Session = Depends(get_db),
):
    prior = db.query(Assignment).filter(Assignment.id == assignment_id).first()
    if not prior:
        raise AppException("Original assignment not found.", status_code=404, code="ASSIGNMENT_NOT_FOUND")
    lead = (
        db.query(Lead)
        .options(joinedload(Lead.organization))
        .filter(Lead.id == prior.lead_id)
        .first()
    )
    if not lead:
        raise AppException("Lead not found.", status_code=404, code="LEAD_NOT_FOUND")

    prior.assignment_status = "Superseded"
    new_assignment = create_assignment_record(
        db=db,
        lead=lead,
        representative_id=payload.new_representative_id,
        actor=current_user,
        allow_override=payload.allow_override,
        override_reason=payload.override_reason or "Reassigned by manager",
        auto_approve=True,
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    db.refresh(new_assignment)
    return api_response(new_assignment, message="Lead reassigned with historical lineage preserved.")
