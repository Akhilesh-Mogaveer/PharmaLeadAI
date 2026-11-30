from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from fastapi import status
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import AppException
from app.models.crm import Lead, SalesRepresentative
from app.models.iam import User
from app.models.workflow import Assignment
from app.services.audit_service import create_notification, record_audit_event


def evaluate_candidates_for_lead(db: Session, lead: Lead) -> List[Dict[str, Any]]:
    """
    Separates hard eligibility constraints (Territory coverage, Active status, Capacity limit)
    from weighted ranking (Specialization 35%, Segment 20%, Capacity 20%, Account Rel 15%, Performance 10%).
    """
    reps = (
        db.query(SalesRepresentative)
        .options(
            joinedload(SalesRepresentative.territories),
            joinedload(SalesRepresentative.specializations),
        )
        .filter(SalesRepresentative.is_active.is_(True))
        .all()
    )

    org_existing_rel = bool(lead.organization and lead.organization.existing_relationship)
    results: List[Dict[str, Any]] = []

    for rep in reps:
        constraint_failures: List[str] = []
        match_reasons: List[str] = []

        # Hard constraint 1: Territory or City match
        rep_territory_ids = {rt.territory_id for rt in rep.territories}
        territory_ok = (
            (lead.territory_id and lead.territory_id in rep_territory_ids)
            or rep.city.lower() == (lead.city or "").lower()
        )
        if not territory_ok:
            constraint_failures.append(f"Outside assigned territory ({rep.city})")
        else:
            match_reasons.append(f"Territory coverage verified ({lead.city})")

        # Hard constraint 2: Availability & capacity
        if rep.availability_status in ("On Leave", "Inactive"):
            constraint_failures.append(f"Representative unavailable ({rep.availability_status})")
        if rep.active_lead_count >= rep.max_capacity:
            constraint_failures.append(
                f"Capacity limit reached ({rep.active_lead_count}/{rep.max_capacity})"
            )

        # Weighted score components
        spec_areas = {sp.therapeutic_area.lower(): sp for sp in rep.specializations}
        target_area = (lead.therapeutic_area or "").lower()
        if target_area in spec_areas and spec_areas[target_area].is_primary:
            spec_pts = 35
            match_reasons.append(f"Primary {lead.therapeutic_area} specialization")
        elif target_area in spec_areas:
            spec_pts = 25
            match_reasons.append(f"Secondary {lead.therapeutic_area} specialization")
        else:
            spec_pts = 10

        seg_match = any(
            sp.segment_focus and lead.entity_type.lower() in sp.segment_focus.lower()
            for sp in rep.specializations
        )
        seg_pts = 20 if seg_match else 11
        if seg_match:
            match_reasons.append(f"{lead.entity_type} segment focus")

        spare = max(0, rep.max_capacity - rep.active_lead_count)
        cap_pts = min(20, round((spare / max(1, rep.max_capacity * 0.5)) * 20))
        if spare > 0:
            match_reasons.append(f"{spare} open capacity slot(s)")

        rel_pts = 15 if (org_existing_rel and territory_ok) else 4
        if rel_pts == 15:
            match_reasons.append("Existing organization relationship in territory")

        perf_pts = min(10, round((float(rep.conversion_rate_pct or 30) / 42.0) * 10))

        raw_score = min(100, spec_pts + seg_pts + cap_pts + rel_pts + perf_pts)
        eligible = len(constraint_failures) == 0

        results.append(
            {
                "representative_id": rep.id,
                "employee_code": rep.employee_code,
                "full_name": rep.full_name,
                "city": rep.city,
                "eligible": eligible,
                "match_score": raw_score if eligible else min(50, int(raw_score * 0.5)),
                "active_lead_count": rep.active_lead_count,
                "max_capacity": rep.max_capacity,
                "availability_status": rep.availability_status,
                "match_reasons": match_reasons,
                "constraint_failures": constraint_failures,
                "score_breakdown": {
                    "therapeutic_specialization": spec_pts,
                    "customer_segment_expertise": seg_pts,
                    "spare_capacity": cap_pts,
                    "existing_relationship": rel_pts,
                    "recent_performance": perf_pts,
                },
            }
        )

    results.sort(key=lambda r: (r["eligible"], r["match_score"]), reverse=True)
    return results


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
        match_score=chosen["match_score"],
        score_breakdown=chosen["score_breakdown"],
        recommendation_reason=reason_text,
        override_reason=override_reason,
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
            metadata={"lead_id": lead.id, "representative_id": representative_id},
            correlation_id=correlation_id,
        )

    return assignment


def approve_assignment_record(
    db: Session,
    assignment: Assignment,
    actor: User,
    correlation_id: Optional[str] = None,
) -> Assignment:
    if assignment.assignment_status == "Approved":
        return assignment
    lead = db.query(Lead).filter(Lead.id == assignment.lead_id).first()
    if not lead:
        raise AppException("Associated lead not found.", status_code=404, code="LEAD_NOT_FOUND")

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
            "eligibility_passed": assignment.eligibility_passed,
            "override_reason": assignment.override_reason,
        },
        correlation_id=correlation_id,
    )
    db.flush()
