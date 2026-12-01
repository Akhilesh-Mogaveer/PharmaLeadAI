"""Enterprise Assignment Service Layer (Phase 4).

Delegates candidate evaluation, optimization, and conflict/fairness analytics directly
to `assignment_analytics` via `assignment_adapter.py`, enforcing human-in-the-loop
governance, strict recommendation-vs-approval separation, conflict/duplicate prevention,
and immutable audit trails.
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from fastapi import status
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import AppException
from app.models.crm import Lead, SalesRepresentative
from app.models.iam import User
from app.models.workflow import Assignment
from app.services.assignment_adapter import (
    evaluate_crm_conflicts_and_fairness,
    evaluate_lead_candidates_canonical,
    optimize_batch_assignments_canonical,
)
from app.services.audit_service import create_notification, record_audit_event


def evaluate_candidates_for_lead(
    db: Session,
    lead: Lead,
    weights: Optional[Dict[str, float]] = None,
    strict_territory: bool = True,
    require_product_match: bool = False,
) -> List[Dict[str, Any]]:
    """
    Delegate single-lead candidate evaluation to canonical `assignment_analytics.AssignmentEngine`
    via `assignment_adapter`. Never duplicates scoring or eligibility algorithms.
    """
    return evaluate_lead_candidates_canonical(
        db=db,
        lead=lead,
        weights=weights,
        strict_territory=strict_territory,
        require_product_match=require_product_match,
    )


def run_batch_assignment_optimization(
    db: Session,
    actor: User,
    lead_ids: Optional[List[str]] = None,
    weights: Optional[Dict[str, float]] = None,
    prioritize_high_priority: bool = True,
    strict_territory: bool = True,
    require_product_match: bool = False,
    force_fallback: bool = False,
    persist_recommendations: bool = True,
    auto_approve: bool = False,
    correlation_id: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Execute global multi-lead optimization using canonical `AssignmentOptimizer`
    (OR-Tools CP-SAT with automatic pure-Python Min-Cost Max-Flow fallback).
    Separates recommendations (`Pending Approval`) from approved assignments unless
    explicitly auto-approved by an authorized manager with zero constraint conflicts.
    """
    q = (
        db.query(Lead)
        .options(joinedload(Lead.organization), joinedload(Lead.primary_contact))
        .filter(Lead.is_archived.is_(False))
    )
    if lead_ids:
        q = q.filter(Lead.id.in_(lead_ids))
    else:
        q = q.filter(Lead.assigned_rep_id.is_(None))

    target_leads = q.all()
    lead_map = {l.id: l for l in target_leads}

    # Skip leads that already have an active Pending Approval assignment to prevent duplicates
    pending_lead_ids = {
        row[0]
        for row in db.query(Assignment.lead_id)
        .filter(Assignment.assignment_status == "Pending Approval")
        .all()
    }

    opt_result = optimize_batch_assignments_canonical(
        db=db,
        leads=target_leads,
        weights=weights,
        prioritize_high_priority=prioritize_high_priority,
        strict_territory=strict_territory,
        require_product_match=require_product_match,
        force_fallback=force_fallback,
    )

    created_assignments: List[Dict[str, Any]] = []
    skipped_existing_pending: List[Dict[str, Any]] = []

    if persist_recommendations:
        for item in opt_result.get("assignments", []):
            l_id = item["lead_id"]
            r_id = item["representative_id"]
            lead_obj = lead_map.get(l_id)
            if not lead_obj:
                continue

            if l_id in pending_lead_ids:
                skipped_existing_pending.append(
                    {
                        "lead_id": l_id,
                        "representative_id": r_id,
                        "reason": "Lead already has a Pending Approval assignment awaiting review.",
                    }
                )
                continue

            assignment = Assignment(
                lead_id=l_id,
                representative_id=r_id,
                recommended_rep_id=r_id,
                assignment_status="Approved" if auto_approve else "Pending Approval",
                eligibility_passed=True,
                match_score=int(round(float(item.get("match_score", 0)))),
                score_breakdown=item.get("breakdown", {}),
                recommendation_reason="; ".join(item.get("reasons", [])) or item.get("explanation", "Optimized batch recommendation"),
                source_service=opt_result.get("source_service", "assignment_analytics.optimization"),
                created_by_id=actor.id,
                approved_by_id=actor.id if auto_approve else None,
                decided_at=datetime.now(timezone.utc) if auto_approve else None,
            )
            db.add(assignment)
            db.flush()
            pending_lead_ids.add(l_id)

            if auto_approve:
                _apply_approved_assignment(db, assignment, lead_obj, actor, correlation_id)

            created_assignments.append(
                {
                    "assignment_id": assignment.id,
                    "lead_id": l_id,
                    "representative_id": r_id,
                    "assignment_status": assignment.assignment_status,
                    "match_score": assignment.match_score,
                }
            )

        record_audit_event(
            db,
            action="BATCH_OPTIMIZATION_EXECUTED",
            entity_type="AssignmentBatch",
            entity_id=f"batch-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}",
            actor=actor,
            metadata={
                "solver_used": opt_result.get("solver_used"),
                "is_fallback": opt_result.get("is_fallback"),
                "optimization_status": opt_result.get("optimization_status"),
                "assigned_count": opt_result.get("assigned_count"),
                "unassigned_count": opt_result.get("unassigned_count"),
                "auto_approved": auto_approve,
                "created_recommendations": len(created_assignments),
            },
            correlation_id=correlation_id,
        )

    opt_result["persisted_recommendations"] = created_assignments
    opt_result["skipped_existing_pending"] = skipped_existing_pending
    return opt_result


def create_assignment_record(
    db: Session,
    lead: Lead,
    representative_id: str,
    actor: User,
    allow_override: bool = False,
    override_reason: Optional[str] = None,
    auto_approve: bool = False,
    correlation_id: Optional[str] = None,
) -> Assignment:
    """
    Create an assignment recommendation (Pending Approval) or explicitly approved assignment.
    Prevents duplicate/conflicting assignments and blocks silent assignment to ineligible reps.
    """
    # Prevent duplicate / concurrent pending assignments unless explicitly overriding
    existing_pending = (
        db.query(Assignment)
        .filter(
            Assignment.lead_id == lead.id,
            Assignment.assignment_status == "Pending Approval",
        )
        .first()
    )
    if existing_pending and not allow_override:
        raise AppException(
            f"Lead '{lead.lead_code}' already has a pending assignment ({existing_pending.id}) awaiting decision.",
            status_code=status.HTTP_409_CONFLICT,
            code="CONCURRENT_ASSIGNMENT_CONFLICT",
        )
    if lead.assigned_rep_id and lead.assigned_rep_id == representative_id and not allow_override:
        raise AppException(
            f"Lead '{lead.lead_code}' is already assigned to this representative.",
            status_code=status.HTTP_409_CONFLICT,
            code="DUPLICATE_ASSIGNMENT",
        )
    if lead.assigned_rep_id and lead.assigned_rep_id != representative_id and not allow_override:
        raise AppException(
            f"Lead '{lead.lead_code}' is already assigned to another representative; use reassign or allow_override.",
            status_code=status.HTTP_409_CONFLICT,
            code="CONFLICTING_ACTIVE_ASSIGNMENT",
        )

    candidates = evaluate_candidates_for_lead(db, lead)
    cand_map = {c["representative_id"]: c for c in candidates}
    chosen = cand_map.get(representative_id)
    if not chosen:
        raise AppException(
            "Target sales representative does not exist or is inactive.",
            status_code=status.HTTP_404_NOT_FOUND,
            code="REPRESENTATIVE_NOT_FOUND",
        )

    top_eligible = next((c for c in candidates if c["eligible"]), None)

    # Never silently assign an ineligible representative!
    if not chosen["eligible"] and not allow_override:
        raise AppException(
            f"Representative '{chosen['full_name']}' failed hard eligibility constraints: "
            f"{'; '.join(chosen['constraint_failures'])}. Explicit override is required.",
            status_code=status.HTTP_400_BAD_REQUEST,
            code="INELIGIBLE_REPRESENTATIVE",
            details={"constraint_failures": chosen["constraint_failures"]},
        )

    if not chosen["eligible"] and allow_override and not override_reason:
        raise AppException(
            "override_reason is mandatory when overriding hard eligibility constraints.",
            status_code=status.HTTP_400_BAD_REQUEST,
            code="OVERRIDE_REASON_REQUIRED",
        )

    if existing_pending and allow_override:
        existing_pending.assignment_status = "Superseded"

    reason_text = (
        "; ".join(chosen["match_reasons"])
        if chosen["match_reasons"]
        else "Manual manager assignment"
    )

    assignment = Assignment(
        lead_id=lead.id,
        representative_id=representative_id,
        recommended_rep_id=top_eligible["representative_id"] if top_eligible else None,
        assignment_status="Approved" if auto_approve else "Pending Approval",
        eligibility_passed=chosen["eligible"],
        match_score=int(chosen["match_score"]),
        score_breakdown=chosen["score_breakdown"],
        recommendation_reason=reason_text,
        override_reason=override_reason,
        source_service=chosen.get("source_service", "assignment_analytics.assignment.assignment_engine"),
        created_by_id=actor.id,
        approved_by_id=actor.id if auto_approve else None,
        decided_at=datetime.now(timezone.utc) if auto_approve else None,
    )
    db.add(assignment)
    db.flush()

    if auto_approve:
        _apply_approved_assignment(db, assignment, lead, actor, correlation_id)
    else:
        record_audit_event(
            db,
            action="ASSIGNMENT_CREATED",
            entity_type="Assignment",
            entity_id=assignment.id,
            actor=actor,
            metadata={
                "lead_id": lead.id,
                "representative_id": representative_id,
                "eligibility_passed": chosen["eligible"],
                "source_service": assignment.source_service,
            },
            correlation_id=correlation_id,
        )

    return assignment


def approve_assignment_record(
    db: Session,
    assignment: Assignment,
    actor: User,
    correlation_id: Optional[str] = None,
) -> Assignment:
    """
    Approve a Pending Approval assignment recommendation and commit representative workload.
    Re-validates capacity/eligibility unless an explicit manager override reason was supplied.
    """
    if assignment.assignment_status == "Approved":
        return assignment
    if assignment.assignment_status in ("Rejected", "Superseded"):
        raise AppException(
            f"Cannot approve assignment in '{assignment.assignment_status}' status.",
            status_code=status.HTTP_409_CONFLICT,
            code="INVALID_ASSIGNMENT_TRANSITION",
        )

    lead = (
        db.query(Lead)
        .options(joinedload(Lead.organization))
        .filter(Lead.id == assignment.lead_id)
        .first()
    )
    if not lead:
        raise AppException("Associated lead not found.", status_code=404, code="LEAD_NOT_FOUND")

    # Prevent conflicting concurrent approvals if lead was already assigned via another record
    if lead.assigned_rep_id and lead.assigned_rep_id != assignment.representative_id and not assignment.override_reason:
        raise AppException(
            f"Lead '{lead.lead_code}' is already assigned to another representative ({lead.assigned_rep_id}).",
            status_code=status.HTTP_409_CONFLICT,
            code="CONFLICTING_ACTIVE_ASSIGNMENT",
        )

    # Re-verify live eligibility at approval time when not an explicit override
    if not assignment.override_reason:
        candidates = evaluate_candidates_for_lead(db, lead)
        chosen = next((c for c in candidates if c["representative_id"] == assignment.representative_id), None)
        if not chosen or not chosen["eligible"]:
            failures = chosen["constraint_failures"] if chosen else ["Representative no longer active"]
            raise AppException(
                f"Cannot approve assignment: representative failed current eligibility constraints ({'; '.join(failures)}).",
                status_code=status.HTTP_400_BAD_REQUEST,
                code="INELIGIBLE_AT_APPROVAL",
                details={"constraint_failures": failures},
            )

    assignment.assignment_status = "Approved"
    assignment.approved_by_id = actor.id
    assignment.decided_at = datetime.now(timezone.utc)
    _apply_approved_assignment(db, assignment, lead, actor, correlation_id)
    return assignment


def _apply_approved_assignment(
    db: Session,
    assignment: Assignment,
    lead: Lead,
    actor: User,
    correlation_id: Optional[str] = None,
) -> None:
    rep = (
        db.query(SalesRepresentative)
        .filter(SalesRepresentative.id == assignment.representative_id)
        .first()
    )
    # Supersede any older Approved assignment on this lead so lineage stays singular
    if lead.assigned_rep_id and lead.assigned_rep_id != assignment.representative_id:
        old_rep = (
            db.query(SalesRepresentative)
            .filter(SalesRepresentative.id == lead.assigned_rep_id)
            .first()
        )
        if old_rep and old_rep.active_lead_count > 0:
            old_rep.active_lead_count -= 1
            if old_rep.active_lead_count < old_rep.max_capacity and old_rep.availability_status == "At Capacity":
                old_rep.availability_status = "Available"

    if rep and lead.assigned_rep_id != rep.id:
        rep.active_lead_count = (rep.active_lead_count or 0) + 1
        if rep.active_lead_count >= rep.max_capacity:
            rep.availability_status = "At Capacity"
        if rep.user_id:
            create_notification(
                db,
                recipient_user_id=rep.user_id,
                category="Lead Assignment",
                title=f"New Lead Assigned: {lead.lead_code}",
                message=f"Lead {lead.lead_code} ({lead.city} • {lead.therapeutic_area}) has been approved and assigned to you.",
                entity_type="Lead",
                entity_id=lead.id,
            )

    lead.assigned_rep_id = assignment.representative_id
    if lead.status in ("New", "Qualified"):
        lead.status = "Assigned"

    action_name = "ASSIGNMENT_OVERRIDE_APPROVED" if assignment.override_reason else "ASSIGNMENT_APPROVED"
    record_audit_event(
        db,
        action=action_name,
        entity_type="Assignment",
        entity_id=assignment.id,
        actor=actor,
        metadata={
            "lead_id": lead.id,
            "representative_id": assignment.representative_id,
            "match_score": assignment.match_score,
            "override_reason": assignment.override_reason,
            "source_service": assignment.source_service,
        },
        correlation_id=correlation_id,
    )


def get_assignment_conflicts_and_fairness(db: Session) -> Dict[str, Any]:
    """Expose live CRM conflict detection & Jain fairness audit via assignment_analytics."""
    return evaluate_crm_conflicts_and_fairness(db)
