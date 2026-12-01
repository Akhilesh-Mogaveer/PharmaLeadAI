"""Phase 4 Integration Tests: Canonical Assignment Analytics & Optimization.

Tests end-to-end integration between FastAPI backend and canonical `assignment_analytics`:
1. Normal single-lead recommendation, recommendation-vs-approval separation, and immutable audit history.
2. Batch multi-lead optimization (`POST /api/v1/assignments/optimize`), documented Min-Cost Max-Flow fallback
   (when OR-Tools is unavailable or `force_fallback=True`), and capacity-balanced allocation.
3. Overloaded representative clamping & strict ineligibility enforcement (both at create and approval time).
4. Incomplete and quarantined ("Duplicate Review") lead handling without crashes or silent assignment.
5. Infeasible batch optimization cases returning `INFEASIBLE_NO_ELIGIBLE_ASSIGNMENT` safely.
6. Duplicate and conflicting assignment guards + conflict/fairness audit endpoint (`GET /api/v1/assignments/conflicts`).
"""
from decimal import Decimal
import uuid

from app.models.crm import (
    Lead,
    Organization,
    RepresentativeSpecialization,
    RepresentativeTerritory,
    SalesRepresentative,
    Territory,
)
from app.models.operations import AuditLog
from app.models.workflow import Assignment


def _mgr_headers(client, suffix: str) -> dict:
    email = f"phase4_mgr_{suffix}@pharmalead.in"
    pw = "Phase4AssignmentTest123!"
    client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "full_name": f"Phase 4 Manager {suffix}",
            "password": pw,
            "role_name": "Sales Manager",
        },
    )
    res = client.post("/api/v1/auth/login", json={"email": email, "password": pw})
    assert res.status_code == 200
    return {"Authorization": f"Bearer {res.json()['data']['access_token']}"}


def _seed_territory_org_and_lead(
    db_session,
    *,
    tag: str,
    city: str,
    state: str = "Maharashtra",
    therapeutic_area: str = "Oncology",
    product_interest: str = "OncoTrack NGS Panel",
    entity_type: str = "Multispecialty Hospital",
    priority: str = "Hot",
    status: str = "Qualified",
    existing_relationship: bool = False,
):
    territory = (
        db_session.query(Territory).filter(Territory.code == f"TERR-{tag}").first()
    )
    if not territory:
        territory = Territory(
            code=f"TERR-{tag}",
            name=f"Zone-{tag}-{city}",
            region="West",
            cities=[city],
            is_active=True,
        )
        db_session.add(territory)
        db_session.flush()

    org = Organization(
        name=f"Hospital-{tag}-{uuid.uuid4().hex[:6]}",
        entity_type=entity_type,
        registration_number=f"REG-{tag}-{uuid.uuid4().hex[:6]}",
        city=city,
        state=state,
        territory_id=territory.id,
        existing_relationship=existing_relationship,
    )
    db_session.add(org)
    db_session.flush()

    lead = Lead(
        lead_code=f"LD-P4-{tag}-{uuid.uuid4().hex[:5].upper()}",
        organization_id=org.id,
        territory_id=territory.id,
        entity_type=entity_type,
        therapeutic_area=therapeutic_area,
        product_interest=product_interest,
        lead_source="Inbound RFP",
        city=city,
        purchase_intent="High",
        estimated_potential_lakhs=Decimal("75.00"),
        qualification_score=85,
        priority=priority,
        status=status,
        consent_status="Granted",
    )
    db_session.add(lead)
    db_session.flush()
    return territory, org, lead


def _seed_rep(
    db_session,
    *,
    tag: str,
    city: str,
    territory: Territory,
    therapeutic_area: str = "Oncology",
    segment_focus: str = "Multispecialty Hospital,Cancer Center",
    active_lead_count: int = 1,
    max_capacity: int = 5,
    availability_status: str = "Available",
    is_active: bool = True,
    conversion_rate: str = "42.00",
):
    uid = uuid.uuid4().hex[:6]
    rep = SalesRepresentative(
        employee_code=f"REP-P4-{tag}-{uid}",
        full_name=f"Rep {tag} {uid}",
        email=f"rep_{tag}_{uid}@pharmalead.in",
        city=city,
        max_capacity=max_capacity,
        active_lead_count=active_lead_count,
        conversion_rate_pct=Decimal(conversion_rate),
        availability_status=availability_status,
        is_active=is_active,
    )
    db_session.add(rep)
    db_session.flush()

    db_session.add(
        RepresentativeTerritory(
            representative_id=rep.id,
            territory_id=territory.id,
            is_primary=True,
        )
    )
    if therapeutic_area:
        db_session.add(
            RepresentativeSpecialization(
                representative_id=rep.id,
                therapeutic_area=therapeutic_area,
                segment_focus=segment_focus,
                proficiency_weight=100,
                is_primary=True,
            )
        )
    db_session.flush()
    return rep


def test_normal_recommendation_governance_separation_and_audit(client, db_session):
    headers = _mgr_headers(client, "norm")
    city = "Nagpur-P4-Norm"
    territory, _org, lead = _seed_territory_org_and_lead(
        db_session,
        tag="NORM",
        city=city,
        existing_relationship=True,
    )
    rep_best = _seed_rep(
        db_session,
        tag="NORM1",
        city=city,
        territory=territory,
        therapeutic_area="Oncology",
        active_lead_count=1,
        max_capacity=6,
        conversion_rate="48.50",
    )
    _seed_rep(
        db_session,
        tag="NORM2",
        city=city,
        territory=territory,
        therapeutic_area="Cardiology",
        active_lead_count=4,
        max_capacity=6,
        conversion_rate="25.00",
    )
    db_session.commit()

    # 1. Request recommendation via canonical engine
    rec_res = client.post(
        "/api/v1/assignments/recommend",
        json={"lead_id": lead.id, "strict_territory": True},
        headers=headers,
    )
    assert rec_res.status_code == 200
    rec_data = rec_res.json()["data"]
    assert rec_data["infeasible"] is False
    assert rec_data["infeasibility_reason"] is None
    assert rec_data["optimization_strategy"] == "assignment_analytics.assignment.assignment_engine"
    top = rec_data["recommended_representative"]
    assert top is not None
    assert top["representative_id"] == rep_best.id
    assert top["eligible"] is True
    assert top["source_service"] == "assignment_analytics.assignment.assignment_engine"
    assert "Verified" in top["why_this_representative"]["territory_match"]

    # 2. Invalid weight configuration rejected at contract boundary (422)
    bad_weight_res = client.post(
        "/api/v1/assignments/recommend",
        json={
            "lead_id": lead.id,
            "weights": {
                "territory": 0,
                "product_specialization": 0,
                "customer_expertise": 0,
                "capacity": 0,
                "previous_relationship": 0,
                "performance": 0,
            },
        },
        headers=headers,
    )
    assert bad_weight_res.status_code == 422

    # 3. Create Pending Approval recommendation (lead.assigned_rep_id remains None, rep load unchanged)
    create_res = client.post(
        "/api/v1/assignments",
        json={
            "lead_id": lead.id,
            "representative_id": rep_best.id,
            "auto_approve": False,
        },
        headers=headers,
    )
    assert create_res.status_code == 201
    assignment_id = create_res.json()["data"]["id"]
    assert create_res.json()["data"]["assignment_status"] == "Pending Approval"

    db_session.expire_all()
    lead_before = db_session.query(Lead).filter(Lead.id == lead.id).first()
    rep_before = db_session.query(SalesRepresentative).filter(SalesRepresentative.id == rep_best.id).first()
    assert lead_before.assigned_rep_id is None
    assert rep_before.active_lead_count == 1

    # 4. Approve recommendation -> transitions lead, updates rep active_lead_count, writes AuditLog
    app_res = client.post(
        f"/api/v1/assignments/{assignment_id}/approve",
        json={"decision_notes": "Approved after territory check"},
        headers=headers,
    )
    assert app_res.status_code == 200
    assert app_res.json()["data"]["assignment_status"] == "Approved"

    db_session.expire_all()
    lead_after = db_session.query(Lead).filter(Lead.id == lead.id).first()
    rep_after = db_session.query(SalesRepresentative).filter(SalesRepresentative.id == rep_best.id).first()
    assert lead_after.assigned_rep_id == rep_best.id
    assert lead_after.status == "Assigned"
    assert rep_after.active_lead_count == 2

    audits = (
        db_session.query(AuditLog)
        .filter(AuditLog.entity_id == assignment_id)
        .order_by(AuditLog.created_at.asc())
        .all()
    )
    actions = [a.action for a in audits]
    assert "ASSIGNMENT_CREATED" in actions
    assert "ASSIGNMENT_APPROVED" in actions


def test_batch_optimization_capacity_balance_and_documented_fallback(client, db_session):
    headers = _mgr_headers(client, "batch")
    city = "Kochi-P4-Batch"
    territory, _org1, lead1 = _seed_territory_org_and_lead(db_session, tag="BAT1", city=city)
    _, _org2, lead2 = _seed_territory_org_and_lead(db_session, tag="BAT2", city=city)
    _, _org3, lead3 = _seed_territory_org_and_lead(db_session, tag="BAT3", city=city)

    # Two reps with capacity 2 and 1 -> 3 total slots across the territory
    rep_a = _seed_rep(
        db_session,
        tag="BATA",
        city=city,
        territory=territory,
        active_lead_count=0,
        max_capacity=2,
    )
    rep_b = _seed_rep(
        db_session,
        tag="BATB",
        city=city,
        territory=territory,
        active_lead_count=0,
        max_capacity=1,
    )
    db_session.commit()

    opt_res = client.post(
        "/api/v1/assignments/optimize",
        json={
            "lead_ids": [lead1.id, lead2.id, lead3.id],
            "force_fallback": True,
            "persist_recommendations": True,
            "auto_approve": False,
        },
        headers=headers,
    )
    assert opt_res.status_code == 200
    data = opt_res.json()["data"]
    assert data["optimization_status"] == "OPTIMAL"
    assert data["solver_used"] == "fallback_max_weight_bipartite"
    assert data["is_fallback"] is True
    assert data["fallback_reason"] is not None
    assert data["assigned_count"] == 3
    assert data["unassigned_count"] == 0
    assert len(data["persisted_recommendations"]) == 3
    assert all(r["assignment_status"] == "Pending Approval" for r in data["persisted_recommendations"])

    # Verify capacity limits honored: rep_a <= 2, rep_b <= 1
    by_rep = {}
    for item in data["assignments"]:
        by_rep[item["representative_id"]] = by_rep.get(item["representative_id"], 0) + 1
    assert by_rep[rep_a.id] == 2
    assert by_rep[rep_b.id] == 1
    assert 0.0 <= data["fairness_metrics"]["jain_fairness_index"] <= 1.0
    assert data["conflict_count"] == len(data["conflicts"])
    assert not any(c.get("conflict_type") == "duplicate_lead_assignment" for c in data["conflicts"])

    # Leads must NOT be auto-assigned until approval
    db_session.expire_all()
    for ld_id in (lead1.id, lead2.id, lead3.id):
        ld = db_session.query(Lead).filter(Lead.id == ld_id).first()
        assert ld.assigned_rep_id is None


def test_overloaded_rep_clamping_recommend_optimize_and_approval_recheck(client, db_session):
    headers = _mgr_headers(client, "overload")
    city = "Indore-P4-Overload"
    territory, _org, lead = _seed_territory_org_and_lead(db_session, tag="OVR", city=city)

    # Create overloaded rep directly in DB (active_lead_count > max_capacity)
    overloaded_rep = _seed_rep(
        db_session,
        tag="OVR1",
        city=city,
        territory=territory,
        active_lead_count=10,
        max_capacity=8,
    )
    # Also create a rep with 1 remaining slot
    eligible_rep = _seed_rep(
        db_session,
        tag="OVR2",
        city=city,
        territory=territory,
        active_lead_count=4,
        max_capacity=5,
    )
    db_session.commit()

    # 1. Recommend handles overloaded rep without crashing AnalyticRep and marks them ineligible
    rec_res = client.post(
        "/api/v1/assignments/recommend",
        json={"lead_id": lead.id},
        headers=headers,
    )
    assert rec_res.status_code == 200
    candidates = rec_res.json()["data"]["ranked_candidates"]
    ovr_cand = next(c for c in candidates if c["representative_id"] == overloaded_rep.id)
    assert ovr_cand["eligible"] is False
    assert any("overloaded" in msg.lower() for msg in ovr_cand["constraint_failures"])
    assert rec_res.json()["data"]["recommended_representative"]["representative_id"] == eligible_rep.id

    # 2. Direct manual assignment to overloaded rep without override blocked (400 INELIGIBLE_REPRESENTATIVE)
    bad_assign = client.post(
        "/api/v1/assignments",
        json={"lead_id": lead.id, "representative_id": overloaded_rep.id},
        headers=headers,
    )
    assert bad_assign.status_code == 400
    assert bad_assign.json()["error"]["code"] == "INELIGIBLE_REPRESENTATIVE"

    # 3. Recommendation created while eligible_rep has 1 spare slot; then eligible_rep fills up before approval
    pend_res = client.post(
        "/api/v1/assignments",
        json={"lead_id": lead.id, "representative_id": eligible_rep.id, "auto_approve": False},
        headers=headers,
    )
    assert pend_res.status_code == 201
    pending_id = pend_res.json()["data"]["id"]

    # Simulate rep reaching capacity before approval decision
    eligible_rep.active_lead_count = eligible_rep.max_capacity
    db_session.commit()

    approve_full = client.post(
        f"/api/v1/assignments/{pending_id}/approve",
        json={"decision_notes": "Attempt approval after capacity filled"},
        headers=headers,
    )
    assert approve_full.status_code == 400
    assert approve_full.json()["error"]["code"] == "INELIGIBLE_AT_APPROVAL"


def test_incomplete_quarantined_and_infeasible_scenarios(client, db_session):
    headers = _mgr_headers(client, "infeas")
    city_ok = "Surat-P4-Infeas"
    territory_ok, _org_q, quarantined_lead = _seed_territory_org_and_lead(
        db_session,
        tag="QUAR",
        city=city_ok,
        status="Duplicate Review",
    )
    _, _org_inc, incomplete_lead = _seed_territory_org_and_lead(
        db_session,
        tag="INCOMP",
        city=city_ok,
        therapeutic_area="",
        product_interest="",
    )
    _seed_rep(
        db_session,
        tag="SUR1",
        city=city_ok,
        territory=territory_ok,
        active_lead_count=0,
        max_capacity=5,
    )

    # Isolated city with only an On Leave rep -> optimization infeasible
    city_empty = "Bhopal-P4-Empty"
    territory_empty, _org_emp, infeasible_lead = _seed_territory_org_and_lead(
        db_session,
        tag="INFEAS",
        city=city_empty,
    )
    _seed_rep(
        db_session,
        tag="BHO1",
        city=city_empty,
        territory=territory_empty,
        availability_status="On Leave",
        active_lead_count=0,
        max_capacity=5,
    )
    db_session.commit()

    # 1. Quarantined lead flagged infeasible on /recommend
    q_res = client.post(
        "/api/v1/assignments/recommend",
        json={"lead_id": quarantined_lead.id},
        headers=headers,
    )
    assert q_res.status_code == 200
    q_data = q_res.json()["data"]
    assert q_data["infeasible"] is True
    assert q_data["recommended_representative"] is None
    assert any("Duplicate Review" in r for r in q_data["incomplete_reasons"])

    # 2. Incomplete lead flagged infeasible on /recommend
    inc_res = client.post(
        "/api/v1/assignments/recommend",
        json={"lead_id": incomplete_lead.id},
        headers=headers,
    )
    assert inc_res.status_code == 200
    assert inc_res.json()["data"]["infeasible"] is True
    assert inc_res.json()["data"]["recommended_representative"] is None

    # 3. Batch optimization with infeasible + incomplete + quarantined leads never assigns ineligibly
    batch_res = client.post(
        "/api/v1/assignments/optimize",
        json={"lead_ids": [quarantined_lead.id, incomplete_lead.id, infeasible_lead.id]},
        headers=headers,
    )
    assert batch_res.status_code == 200
    b_data = batch_res.json()["data"]
    assert b_data["optimization_status"] == "INFEASIBLE_NO_ELIGIBLE_ASSIGNMENT"
    assert b_data["assigned_count"] == 0
    assert b_data["unassigned_count"] == 3
    assert b_data["persisted_recommendations"] == []


def test_duplicate_and_conflicting_assignment_guards_and_conflict_audit(client, db_session):
    headers = _mgr_headers(client, "dup")
    city = "Jaipur-P4-Dup"
    territory, _org, lead = _seed_territory_org_and_lead(db_session, tag="DUP", city=city)
    rep1 = _seed_rep(
        db_session,
        tag="DUP1",
        city=city,
        territory=territory,
        active_lead_count=0,
        max_capacity=5,
    )
    rep2 = _seed_rep(
        db_session,
        tag="DUP2",
        city=city,
        territory=territory,
        active_lead_count=0,
        max_capacity=5,
    )
    db_session.commit()

    # First pending recommendation succeeds
    r1 = client.post(
        "/api/v1/assignments",
        json={"lead_id": lead.id, "representative_id": rep1.id, "auto_approve": False},
        headers=headers,
    )
    assert r1.status_code == 201

    # Competing pending recommendation for same lead blocked (409 CONCURRENT_ASSIGNMENT_CONFLICT)
    r_conflict = client.post(
        "/api/v1/assignments",
        json={"lead_id": lead.id, "representative_id": rep2.id, "auto_approve": False},
        headers=headers,
    )
    assert r_conflict.status_code == 409
    assert r_conflict.json()["error"]["code"] == "CONCURRENT_ASSIGNMENT_CONFLICT"

    # Approve first recommendation -> then duplicate/conflicting approved assignment also blocked
    a_id = r1.json()["data"]["id"]
    app_res = client.post(f"/api/v1/assignments/{a_id}/approve", json={}, headers=headers)
    assert app_res.status_code == 200

    dup_same = client.post(
        "/api/v1/assignments",
        json={"lead_id": lead.id, "representative_id": rep1.id, "auto_approve": False},
        headers=headers,
    )
    assert dup_same.status_code == 409
    assert dup_same.json()["error"]["code"] == "DUPLICATE_ASSIGNMENT"

    dup_other = client.post(
        "/api/v1/assignments",
        json={"lead_id": lead.id, "representative_id": rep2.id, "auto_approve": False},
        headers=headers,
    )
    assert dup_other.status_code == 409
    assert dup_other.json()["error"]["code"] == "CONFLICTING_ACTIVE_ASSIGNMENT"

    # Conflict & fairness audit endpoint works and stays above /{assignment_id}
    audit_res = client.get("/api/v1/assignments/conflicts", headers=headers)
    assert audit_res.status_code == 200
    audit_data = audit_res.json()["data"]
    assert "counts_by_type" in audit_data
    assert "conflicts" in audit_data
    assert "fairness_metrics" in audit_data
    assert "jain_fairness_index" in audit_data["fairness_metrics"]
