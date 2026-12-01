"""Canonical Adapter Bridging Backend CRM Models to `assignment_analytics` (Phase 4).

Reuses the canonical `assignment_analytics` implementation:
- `AssignmentEngine` (hard eligibility gates + 6-factor weighted scoring + explanations)
- `AssignmentOptimizer` (Google OR-Tools CP-SAT + pure-Python Min-Cost Max-Flow fallback)
- `ConflictDetector` & `compute_fairness_metrics` (workload balance, duplicates, Jain index)

Zero assignment scoring or optimization algorithms are duplicated here.
"""
from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
import sys
from typing import Any, Dict, List, Optional, Sequence, Tuple

from sqlalchemy.orm import Session, joinedload

REPO_ROOT = Path(__file__).resolve().parents[3]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from assignment_analytics.assignment.assignment_engine import (  # noqa: E402
    AssignmentEngine,
    AssignmentWeights,
    CandidateEvaluation,
)
from assignment_analytics.conflict_detection.conflict_detector import (  # noqa: E402
    ConflictDetector,
    compute_fairness_metrics,
)
from assignment_analytics.leads.lead import Lead as AnalyticLead  # noqa: E402
from assignment_analytics.optimization.ortools_optimizer import (  # noqa: E402
    ORTOOLS_AVAILABLE,
    AssignmentOptimizer,
)
from assignment_analytics.representatives.representative import (  # noqa: E402
    Representative as AnalyticRep,
)

from app.models.crm import Lead, SalesRepresentative, Territory  # noqa: E402


def _adapt_weights(weights: Optional[Dict[str, float]]) -> AssignmentWeights:
    """Convert backend/API weight config dict into canonical AssignmentWeights."""
    if not weights:
        return AssignmentWeights()
    return AssignmentWeights(
        territory=float(weights.get("territory", 25.0)),
        product_specialization=float(
            weights.get("product_specialization", weights.get("therapeutic_specialization", 25.0))
        ),
        customer_expertise=float(
            weights.get("customer_expertise", weights.get("customer_segment_expertise", 15.0))
        ),
        capacity=float(weights.get("capacity", weights.get("spare_capacity", 15.0))),
        previous_relationship=float(
            weights.get("previous_relationship", weights.get("existing_relationship", 10.0))
        ),
        performance=float(weights.get("performance", weights.get("recent_performance", 10.0))),
    )


def _map_crm_priority(priority: Optional[str]) -> str:
    p = (priority or "Warm").strip()
    if p in ("High", "Hot", "Medium", "Warm", "Low", "Cold"):
        return p
    if p.lower() == "critical":
        return "Hot"
    return "Warm"


def _map_crm_status(status: Optional[str], assigned_rep_id: Optional[str]) -> str:
    if assigned_rep_id:
        return "Assigned"
    st = (status or "").strip().lower()
    if st in ("won", "converted"):
        return "Converted"
    if st in ("lost", "disqualified", "archived"):
        return "Lost"
    if st == "assigned":
        return "Assigned"
    return "Unassigned"


def check_lead_completeness_and_quarantine(lead: Lead) -> List[str]:
    """Identify lead-level barriers (quarantine or missing critical assignment attributes)."""
    issues: List[str] = []
    if lead.status == "Duplicate Review":
        issues.append("Lead is quarantined in 'Duplicate Review' and cannot be assigned.")
    if lead.is_archived:
        issues.append("Lead is archived.")
    if not (lead.city or "").strip() and not lead.territory_id:
        issues.append("Lead is missing required geographic city/territory.")
    if not (lead.therapeutic_area or "").strip() and not (lead.product_interest or "").strip():
        issues.append("Lead is missing required therapeutic area / product interest.")
    if not (lead.entity_type or "").strip():
        issues.append("Lead is missing organization entity type.")
    return issues


def _resolve_lead_territory_label(lead: Lead, territory_lookup: Dict[str, Territory]) -> str:
    if lead.territory_id and lead.territory_id in territory_lookup:
        t = territory_lookup[lead.territory_id]
        return (lead.city or t.name or "Unknown").strip()
    return (lead.city or "Unknown").strip() or "Unknown"


def _resolve_rep_territory_string(
    rep: SalesRepresentative,
    territory_lookup: Dict[str, Territory],
    target_lead: Optional[Lead] = None,
) -> Tuple[str, bool]:
    """
    Build territory token string for AnalyticRep so AssignmentEngine accurately evaluates
    exact city/territory matches (1.0), regional cluster overlaps (0.75), or mismatches.
    Returns (territory_string_for_engine, covers_target_lead).
    """
    rep_city = (rep.city or "").strip()
    rep_territory_ids = {rt.territory_id for rt in rep.territories}
    covered_tokens: List[str] = []
    if rep_city:
        covered_tokens.append(rep_city)
    for tid in rep_territory_ids:
        t = territory_lookup.get(tid)
        if t:
            if t.name:
                covered_tokens.append(t.name)
            for c in t.cities or []:
                if c:
                    covered_tokens.append(str(c))

    if target_lead is not None:
        lead_city = (target_lead.city or "").strip().lower()
        covers_via_tid = bool(target_lead.territory_id and target_lead.territory_id in rep_territory_ids)
        covers_via_city = bool(lead_city and any(tok.lower() == lead_city for tok in covered_tokens))
        if covers_via_city and rep_city.lower() == lead_city:
            return rep_city, True
        if covers_via_tid or covers_via_city:
            # Covered via territory cluster / secondary city -> use composite string so partial match applies
            joined = " | ".join(dict.fromkeys(covered_tokens)) or rep_city or "Unknown"
            return joined, True
        return rep_city or (" | ".join(covered_tokens) or "Unassigned"), False

    # Multi-lead optimizer mode: expose all covered cities & territory names
    joined = " | ".join(dict.fromkeys(covered_tokens)) or rep_city or "Unassigned"
    return joined, False


def db_lead_to_analytic_lead(
    lead: Lead,
    territory_lookup: Dict[str, Territory],
    force_unassigned: bool = False,
) -> AnalyticLead:
    """Convert CRM Lead ORM model into canonical `assignment_analytics.leads.lead.Lead`."""
    org = getattr(lead, "organization", None)
    cnt = getattr(lead, "primary_contact", None)
    customer_name = org.name if org else f"Organization-{lead.organization_id}"
    territory_label = _resolve_lead_territory_label(lead, territory_lookup)
    product_label = (lead.therapeutic_area or lead.product_interest or "Unspecified").strip() or "Unspecified"
    customer_type = (lead.entity_type or "Multispecialty Hospital").strip() or "Multispecialty Hospital"

    return AnalyticLead(
        lead_id=lead.id,
        customer_name=customer_name,
        territory=territory_label,
        product=product_label,
        customer_type=customer_type,
        priority=_map_crm_priority(lead.priority),
        customer_id=lead.organization_id,
        lead_source=lead.lead_source,
        city=lead.city,
        contact_name=cnt.full_name if cnt else None,
        contact_email=cnt.email if cnt else None,
        assigned_rep_id=None if force_unassigned else lead.assigned_rep_id,
        assignment_status="Unassigned" if force_unassigned else _map_crm_status(lead.status, lead.assigned_rep_id),
        estimated_value=float(lead.estimated_potential_lakhs or 0.0),
        qualification_score=float(lead.qualification_score) if lead.qualification_score is not None else None,
        notes=lead.notes or "",
    )


def db_rep_to_analytic_rep(
    rep: SalesRepresentative,
    lead_org_id: Optional[str],
    lead_org_existing_rel: bool,
    territory_lookup: Dict[str, Territory],
    target_lead: Optional[Lead] = None,
) -> Tuple[AnalyticRep, Dict[str, Any]]:
    """
    Convert CRM SalesRepresentative ORM model into canonical `AnalyticRep`.
    Safely clamps overloaded active_lead_count so Representative.__init__ never crashes,
    returning metadata preserving the real CRM workload and overloaded flag.
    """
    rep_territory_str, covers_target = _resolve_rep_territory_string(rep, territory_lookup, target_lead=target_lead)

    # Order specializations: primary first, then secondary
    sorted_specs = sorted(rep.specializations, key=lambda s: (0 if s.is_primary else 1, s.therapeutic_area))
    product_specs = [sp.therapeutic_area for sp in sorted_specs if sp.therapeutic_area]
    segment_focus: List[str] = []
    for sp in sorted_specs:
        if sp.segment_focus:
            for part in sp.segment_focus.split(","):
                clean = part.strip()
                if clean and clean not in segment_focus:
                    segment_focus.append(clean)

    max_cap = max(1, int(rep.max_capacity or 1))
    actual_workload = max(0, int(rep.active_lead_count or 0))
    is_overloaded = actual_workload > max_cap
    clamped_workload = min(actual_workload, max_cap)

    is_available = (
        bool(rep.is_active)
        and rep.availability_status not in ("On Leave", "Inactive", "At Capacity")
    )

    prev_rels: List[str] = []
    if lead_org_id and lead_org_existing_rel and (covers_target or target_lead is None):
        prev_rels.append(lead_org_id)

    analytic_rep = AnalyticRep(
        representative_id=rep.id,
        name=rep.full_name,
        territory=rep_territory_str,
        product_specialization=product_specs,
        customer_segment_expertise=segment_focus,
        active_workload=clamped_workload,
        maximum_capacity=max_cap,
        availability=is_available,
        previous_customer_relationships=prev_rels,
        performance_history={"conversion_rate": float(rep.conversion_rate_pct or 0.0)},
    )

    meta = {
        "employee_code": rep.employee_code,
        "city": rep.city,
        "availability_status": rep.availability_status,
        "actual_workload": actual_workload,
        "max_capacity": max_cap,
        "is_overloaded": is_overloaded,
        "conversion_rate_pct": float(rep.conversion_rate_pct or 0.0),
        "primary_specialty": product_specs[0] if product_specs else None,
        "territory_ids": [rt.territory_id for rt in rep.territories],
    }
    return analytic_rep, meta


def _load_territories_and_reps(db: Session) -> Tuple[Dict[str, Territory], List[SalesRepresentative]]:
    territories = {t.id: t for t in db.query(Territory).all()}
    reps = (
        db.query(SalesRepresentative)
        .options(
            joinedload(SalesRepresentative.territories),
            joinedload(SalesRepresentative.specializations),
        )
        .filter(SalesRepresentative.is_active.is_(True))
        .all()
    )
    return territories, reps


def evaluate_lead_candidates_canonical(
    db: Session,
    lead: Lead,
    weights: Optional[Dict[str, float]] = None,
    strict_territory: bool = True,
    require_product_match: bool = False,
) -> List[Dict[str, Any]]:
    """
    Evaluate all active representatives for a single CRM Lead by delegating directly to
    canonical `assignment_analytics.assignment.assignment_engine.AssignmentEngine`.
    Preserves full compatibility with existing backend recommendation consumers while
    adding Phase 4 explainability & feasibility diagnostics.
    """
    territory_lookup, db_reps = _load_territories_and_reps(db)
    if not db_reps:
        return []

    analytic_lead = db_lead_to_analytic_lead(lead, territory_lookup)
    lead_issues = check_lead_completeness_and_quarantine(lead)
    org_existing_rel = bool(lead.organization and lead.organization.existing_relationship)

    analytic_reps: List[AnalyticRep] = []
    meta_by_id: Dict[str, Dict[str, Any]] = {}
    for rep in db_reps:
        a_rep, meta = db_rep_to_analytic_rep(
            rep,
            lead_org_id=lead.organization_id,
            lead_org_existing_rel=org_existing_rel,
            territory_lookup=territory_lookup,
            target_lead=lead,
        )
        analytic_reps.append(a_rep)
        meta_by_id[rep.id] = meta

    cfg_weights = _adapt_weights(weights)
    engine = AssignmentEngine(
        weights=cfg_weights,
        strict_territory=strict_territory,
        require_product_match=require_product_match,
    )
    ranked: List[CandidateEvaluation] = engine.rank_representatives(
        lead=analytic_lead,
        representatives=analytic_reps,
        include_ineligible=True,
    )

    results: List[Dict[str, Any]] = []
    for ev in ranked:
        meta = meta_by_id[ev.representative_id]
        failures = list(ev.constraint_failures)

        # Inject lead-level barriers (quarantined/incomplete) & exact overload counts
        for issue in lead_issues:
            if issue not in failures:
                failures.insert(0, issue)
        if meta["is_overloaded"]:
            failures = [
                f"Representative is overloaded ({meta['actual_workload']}/{meta['max_capacity']} active leads)."
                if "Capacity limit reached" in f
                else f
                for f in failures
            ]

        eligible = ev.eligible and len(lead_issues) == 0 and not meta["is_overloaded"]
        match_score = round(ev.total_score) if eligible else min(50, round(ev.total_score if not ev.eligible else ev.total_score * 0.5))
        spare = max(0, meta["max_capacity"] - meta["actual_workload"])

        bd = ev.breakdown
        why_breakdown = {
            "territory_match": (
                f"Verified ({lead.city or analytic_lead.territory})"
                if bd.get("territory", 0) > 0
                else f"Mismatch ({meta['city']} vs {lead.city or 'Unknown'})"
            ),
            "therapeutic_expertise": (
                f"Direct specialization ({lead.therapeutic_area})"
                if bd.get("product_specialization", 0) >= 20
                else (
                    f"Related therapy coverage ({lead.therapeutic_area})"
                    if bd.get("product_specialization", 0) >= 12
                    else f"Cross-therapy fallback ({lead.therapeutic_area or 'Unspecified'})"
                )
            ),
            "segment_expertise": (
                f"Direct {lead.entity_type} experience"
                if bd.get("customer_expertise", 0) >= 10
                else "General institutional B2B segment"
            ),
            "available_capacity": f"{spare} free of {meta['max_capacity']} max ({meta['actual_workload']} active)",
            "relationship_history": (
                "Prior institutional relationship on file"
                if bd.get("previous_relationship", 0) > 0
                else "Net-new institutional outreach"
            ),
        }

        results.append(
            {
                "representative_id": ev.representative_id,
                "employee_code": meta["employee_code"],
                "full_name": ev.representative_name,
                "city": meta["city"],
                "territory": ev.territory,
                "specialty": meta["primary_specialty"],
                "eligible": eligible,
                "match_score": match_score,
                "total_match_score": match_score,
                "active_lead_count": meta["actual_workload"],
                "max_capacity": meta["max_capacity"],
                "spare_capacity": spare,
                "availability_status": meta["availability_status"],
                "conversion_rate_pct": meta["conversion_rate_pct"],
                "match_reasons": ev.reasons,
                "constraint_failures": failures,
                "why_this_representative": why_breakdown,
                "score_breakdown": bd,
                "source_service": "assignment_analytics.assignment.assignment_engine",
            }
        )

    results.sort(key=lambda r: (r["eligible"], r["match_score"], r["spare_capacity"]), reverse=True)
    return results


def optimize_batch_assignments_canonical(
    db: Session,
    leads: Sequence[Lead],
    weights: Optional[Dict[str, float]] = None,
    prioritize_high_priority: bool = True,
    strict_territory: bool = True,
    require_product_match: bool = False,
    force_fallback: bool = False,
) -> Dict[str, Any]:
    """
    Execute global multi-lead assignment optimization via canonical `AssignmentOptimizer`
    (OR-Tools CP-SAT when available, or automatic pure-Python Min-Cost Max-Flow fallback).
    Never commits mutations directly inside the optimizer — caller decides recommendation persistence.
    """
    territory_lookup, db_reps = _load_territories_and_reps(db)

    valid_analytic_leads: List[AnalyticLead] = []
    lead_by_id: Dict[str, Lead] = {}
    blocked_leads: List[Dict[str, Any]] = []

    for db_lead in leads:
        lead_by_id[db_lead.id] = db_lead
        issues = check_lead_completeness_and_quarantine(db_lead)
        if issues:
            blocked_leads.append(
                {
                    "lead_id": db_lead.id,
                    "lead_code": db_lead.lead_code,
                    "customer_name": db_lead.organization.name if db_lead.organization else db_lead.organization_id,
                    "territory": db_lead.city or "Unknown",
                    "product": db_lead.therapeutic_area or "Unspecified",
                    "priority": db_lead.priority,
                    "reason": "; ".join(issues),
                }
            )
            continue
        valid_analytic_leads.append(db_lead_to_analytic_lead(db_lead, territory_lookup))

    analytic_reps: List[AnalyticRep] = []
    rep_meta: Dict[str, Dict[str, Any]] = {}
    for rep in db_reps:
        a_rep, meta = db_rep_to_analytic_rep(
            rep,
            lead_org_id=None,
            lead_org_existing_rel=False,
            territory_lookup=territory_lookup,
            target_lead=None,
        )
        analytic_reps.append(a_rep)
        rep_meta[rep.id] = meta

    cfg_weights = _adapt_weights(weights)
    engine = AssignmentEngine(
        weights=cfg_weights,
        strict_territory=strict_territory,
        require_product_match=require_product_match,
    )
    optimizer = AssignmentOptimizer(assignment_engine=engine, weights=cfg_weights)

    opt_result = optimizer.optimize_assignments(
        leads=valid_analytic_leads,
        representatives=analytic_reps,
        commit=False,
        force_fallback=force_fallback,
        weights=cfg_weights,
        prioritize_high_priority=prioritize_high_priority,
    )

    # Merge any blocked/incomplete leads into unassigned summary
    all_unassigned = list(opt_result.get("unassigned", [])) + blocked_leads
    if blocked_leads and opt_result["optimization_status"] == "OPTIMAL":
        opt_result["optimization_status"] = "PARTIAL_OPTIMAL"
    elif blocked_leads and opt_result["assigned_count"] == 0:
        opt_result["optimization_status"] = "INFEASIBLE_NO_ELIGIBLE_ASSIGNMENT"

    opt_result["unassigned"] = all_unassigned
    opt_result["unassigned_count"] = len(all_unassigned)

    # Run ConflictDetector & compute fairness metrics over the proposed plan
    proposed_pairs = [
        {"lead_id": a["lead_id"], "representative_id": a["representative_id"]}
        for a in opt_result.get("assignments", [])
    ]
    detector = ConflictDetector()
    conflict_report = detector.detect_conflicts(
        leads=valid_analytic_leads,
        representatives=analytic_reps,
        proposed_assignments=proposed_pairs,
    )

    extra_loads: Dict[str, int] = {}
    for a in opt_result.get("assignments", []):
        rid = a["representative_id"]
        extra_loads[rid] = extra_loads.get(rid, 0) + 1
    fairness = compute_fairness_metrics(analytic_reps, additional_loads=extra_loads)

    solver_used = opt_result.get("solver_used", "fallback_max_weight_bipartite")
    is_fallback = solver_used != "ortools_cp_sat"
    fallback_reason = None
    if is_fallback:
        fallback_reason = (
            "Forced pure-Python Min-Cost Max-Flow bipartite fallback"
            if force_fallback
            else "Google OR-Tools CP-SAT unavailable in runtime; used canonical Min-Cost Max-Flow bipartite solver"
        )

    conflicts_list = conflict_report.get("conflicts", [])
    return {
        **opt_result,
        "is_fallback": is_fallback,
        "fallback_reason": fallback_reason,
        "conflicts": conflicts_list,
        "conflict_count": conflict_report.get("total_conflicts", len(conflicts_list)),
        "fairness_metrics": fairness,
        "evaluated_at": datetime.now(timezone.utc).isoformat(),
        "source_service": f"assignment_analytics.optimization.{solver_used}",
    }


def evaluate_crm_conflicts_and_fairness(db: Session) -> Dict[str, Any]:
    """Run canonical ConflictDetector and Jain's Fairness Index across live CRM state."""
    territory_lookup, db_reps = _load_territories_and_reps(db)
    db_leads = (
        db.query(Lead)
        .options(joinedload(Lead.organization), joinedload(Lead.primary_contact))
        .filter(Lead.is_archived.is_(False))
        .all()
    )

    analytic_leads = [db_lead_to_analytic_lead(l, territory_lookup) for l in db_leads]
    analytic_reps = [
        db_rep_to_analytic_rep(r, None, False, territory_lookup)[0] for r in db_reps
    ]

    detector = ConflictDetector()
    report = detector.detect_conflicts(leads=analytic_leads, representatives=analytic_reps)
    fairness = compute_fairness_metrics(analytic_reps)
    return {
        **report,
        "fairness_metrics": fairness,
        "evaluated_at": datetime.now(timezone.utc).isoformat(),
        "source_service": "assignment_analytics.conflict_detection.conflict_detector",
    }
