from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from fastapi import status
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import AppException
from app.models.crm import Lead, SalesRepresentative
from app.models.iam import User
from app.models.workflow import Assignment
from app.services.audit_service import create_notification, record_audit_event


DEFAULT_ASSIGNMENT_WEIGHTS: Dict[str, float] = {
    "therapeutic_specialization": 35.0,
    "customer_segment_expertise": 20.0,
    "spare_capacity": 20.0,
    "existing_relationship": 15.0,
    "recent_performance": 10.0,
}


def evaluate_candidates_for_lead(
    db: Session,
    lead: Lead,
    weights: Optional[Dict[str, float]] = None,
) -> List[Dict[str, Any]]:
    """
    Separates hard eligibility constraints (Territory coverage, Availability, Capacity limit,
    Consent/Duplicate restriction) from configurable weighted ranking criteria and generates
    a structured 'why_this_representative' explanation for every candidate.
    """
    cfg = {**DEFAULT_ASSIGNMENT_WEIGHTS, **(weights or {})}
    weight_total = sum(max(0.0, float(v)) for v in cfg.values()) or 100.0
    norm = {k: (max(0.0, float(v)) / weight_total) * 100.0 for k, v in cfg.items()}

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

        # Hard constraint 1: Lead quarantine check
        if lead.status == "Duplicate Review":
            constraint_failures.append("Lead is quarantined in Duplicate Review")

        # Hard constraint 2: Territory or City match
        rep_territory_ids = {rt.territory_id for rt in rep.territories}
        territory_ok = (
            (lead.territory_id and lead.territory_id in rep_territory_ids)
            or rep.city.lower() == (lead.city or "").lower()
        )
        if not territory_ok:
            constraint_failures.append(f"Outside assigned territory ({rep.city} vs {lead.city})")
        else:
            match_reasons.append(f"Territory coverage verified ({lead.city})")

        # Hard constraint 3: Availability & capacity
        if rep.availability_status in ("On Leave", "Inactive"):
            constraint_failures.append(f"Representative unavailable ({rep.availability_status})")
        if rep.active_lead_count >= rep.max_capacity or rep.availability_status == "At Capacity":
            constraint_failures.append(
                f"Capacity limit reached ({rep.active_lead_count}/{rep.max_capacity})"
            )

        # Weighted component 1: Therapeutic & product specialization
        spec_areas = {sp.therapeutic_area.lower(): sp for sp in rep.specializations}
        target_area = (lead.therapeutic_area or "").lower()
        if target_area in spec_areas and spec_areas[target_area].is_primary:
            spec_ratio = 1.0
            ther_explain = f"Primary {lead.therapeutic_area} specialist"
            match_reasons.append(f"Primary {lead.therapeutic_area} specialization")
        elif target_area in spec_areas:
            spec_ratio = 0.72
            ther_explain = f"Secondary {lead.therapeutic_area} coverage"
            match_reasons.append(f"Secondary {lead.therapeutic_area} specialization")
        else:
            spec_ratio = 0.28
            ther_explain = f"Cross-therapy fallback for {lead.therapeutic_area}"

        # Weighted component 2: Customer segment experience
        seg_match = any(
            sp.segment_focus and lead.entity_type.lower() in sp.segment_focus.lower()
            for sp in rep.specializations
        )
        seg_ratio = 1.0 if seg_match else 0.50
        if seg_match:
            match_reasons.append(f"{lead.entity_type} segment focus")

        # Weighted component 3: Available capacity / workload balance
        spare = max(0, rep.max_capacity - rep.active_lead_count)
        cap_ratio = min(1.0, spare / max(1.0, rep.max_capacity * 0.5))
        if spare > 0:
            match_reasons.append(f"{spare} open capacity slot(s) ({rep.active_lead_count}/{rep.max_capacity})")

        # Weighted component 4: Previous account relationship
        rel_ok = bool(org_existing_rel and territory_ok)
        rel_ratio = 1.0 if rel_ok else 0.25
        if rel_ok:
            match_reasons.append("Existing institutional account relationship in territory")

        # Weighted component 5: Historical conversion performance
        perf_ratio = min(1.0, float(rep.conversion_rate_pct or 30) / 42.0)

        spec_pts = round(norm["therapeutic_specialization"] * spec_ratio)
        seg_pts = round(norm["customer_segment_expertise"] * seg_ratio)
        cap_pts = round(norm["spare_capacity"] * cap_ratio)
        rel_pts = round(norm["existing_relationship"] * rel_ratio)
        perf_pts = round(norm["recent_performance"] * perf_ratio)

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
                "spare_capacity": spare,
                "availability_status": rep.availability_status,
                "conversion_rate_pct": float(rep.conversion_rate_pct or 0),
                "match_reasons": match_reasons,
                "constraint_failures": constraint_failures,
                "why_this_representative": {
                    "territory_match": f"Verified ({lead.city})" if territory_ok else f"Mismatch ({rep.city})",
                    "therapeutic_expertise": ther_explain,
                    "segment_expertise": f"Direct {lead.entity_type} experience" if seg_match else "General B2B segment",
                    "available_capacity": f"{spare} free of {rep.max_capacity} max active leads",
                    "relationship_history": "Prior institutional relationship on file" if rel_ok else "Net-new institutional outreach",
                },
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
    # Prevent duplicate / concurrent active assignments unless explicitly overriding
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
            "match_score": assignment.match_score,
            "override_reason": assignment.override_reason,
        },
        correlation_id=correlation_id,
    )
