"""
Part J §27 — Complete 16-Step End-to-End Commercial Workflow Validation
Executes against the actual FastAPI routers and migrated database.
"""


def test_complete_16_step_hospital_lead_workflow(client):
    pw = "EnterpriseE2E!2026"

    # 1. Register & log in Administrator
    client.post(
        "/api/v1/auth/register",
        json={"email": "e2e_admin@pharmalead.in", "full_name": "Rohan Admin", "password": pw, "role_name": "Administrator"},
    )
    admin_login = client.post("/api/v1/auth/login", json={"email": "e2e_admin@pharmalead.in", "password": pw})
    assert admin_login.status_code == 200
    admin_headers = {"Authorization": f"Bearer {admin_login.json()['data']['access_token']}"}

    # Also register Bengaluru Oncology Representative so notification delivery is verified end-to-end
    rep_reg = client.post(
        "/api/v1/auth/register",
        json={"email": "ananya.e2e@pharmalead.in", "full_name": "Ananya Rao", "password": pw, "role_name": "Sales Representative"},
    )
    rep_user_id = rep_reg.json()["data"]["id"]
    rep_login = client.post("/api/v1/auth/login", json={"email": "ananya.e2e@pharmalead.in", "password": pw})
    rep_headers = {"Authorization": f"Bearer {rep_login.json()['data']['access_token']}"}

    # Provision Bengaluru territory & Ananya Rao profile as Admin
    terr_res = client.post(
        "/api/v1/territories",
        json={"code": "TERR-BLR-E2E", "name": "Karnataka Metro (Bengaluru E2E)", "region": "South Zone", "cities": ["Bengaluru"]},
        headers=admin_headers,
    )
    assert terr_res.status_code == 201
    terr_id = terr_res.json()["data"]["id"]

    rep_res = client.post(
        "/api/v1/representatives",
        json={
            "user_id": rep_user_id,
            "employee_code": "REP-E2E-01",
            "full_name": "Ananya Rao",
            "email": "ananya.e2e@pharmalead.in",
            "city": "Bengaluru",
            "max_capacity": 12,
            "territory_ids": [terr_id],
            "primary_therapeutic_area": "Oncology",
            "segment_focus": "Multispecialty Hospital",
        },
        headers=admin_headers,
    )
    assert rep_res.status_code == 201
    rep_id = rep_res.json()["data"]["id"]

    # 2. Sales Manager logs in
    client.post(
        "/api/v1/auth/register",
        json={"email": "e2e_manager@pharmalead.in", "full_name": "Meenakshi Iyer", "password": pw, "role_name": "Sales Manager"},
    )
    mgr_login = client.post("/api/v1/auth/login", json={"email": "e2e_manager@pharmalead.in", "password": pw})
    assert mgr_login.status_code == 200
    mgr_headers = {"Authorization": f"Bearer {mgr_login.json()['data']['access_token']}"}

    # 3 & 4. Organization information is saved (ABC Multispecialty Hospital, Bengaluru)
    org_res = client.post(
        "/api/v1/organizations",
        json={
            "name": "ABC Multispecialty Hospital",
            "entity_type": "Multispecialty Hospital",
            "registration_number": "KA-BLR-E2E-88412",
            "city": "Bengaluru",
            "state": "Karnataka",
            "territory_id": terr_id,
            "scale_indicator": "650 Beds • NABL Molecular Lab",
            "existing_relationship": True,
        },
        headers=mgr_headers,
    )
    assert org_res.status_code == 201
    org_id = org_res.json()["data"]["id"]

    # 5. Contact information is linked
    contact_res = client.post(
        "/api/v1/contacts",
        json={
            "organization_id": org_id,
            "full_name": "Dr. Arvind Deshmukh",
            "job_title": "Head of Molecular Oncology",
            "department": "Molecular Oncology",
            "email": "a.deshmukh@abchospital-e2e.in",
            "phone": "+91 80 4129 8800",
            "consent_status": "Granted",
        },
        headers=mgr_headers,
    )
    assert contact_res.status_code == 201
    contact_id = contact_res.json()["data"]["id"]

    # 3 (cont.) Hospital lead is submitted
    lead_res = client.post(
        "/api/v1/leads",
        json={
            "organization_id": org_id,
            "primary_contact_id": contact_id,
            "territory_id": terr_id,
            "entity_type": "Multispecialty Hospital",
            "therapeutic_area": "Oncology",
            "product_interest": "OncoTrack Comprehensive NGS Assay Suite",
            "lead_source": "Product Demo Request",
            "city": "Bengaluru",
            "purchase_intent": "High - Immediate Evaluation",
            "estimated_potential_lakhs": "85.00",
        },
        headers=mgr_headers,
    )
    assert lead_res.status_code == 201
    lead_id = lead_res.json()["data"]["id"]

    # 6. The lead is retrieved
    fetched_lead = client.get(f"/api/v1/leads/{lead_id}", headers=mgr_headers)
    assert fetched_lead.status_code == 200
    assert fetched_lead.json()["data"]["organization_id"] == org_id

    # 7. Qualification data is recorded
    qual_res = client.post(
        f"/api/v1/leads/{lead_id}/qualification",
        json={
            "total_score": 92,
            "components": {
                "organization_fit": 28,
                "purchase_intent": 28,
                "engagement": 14,
                "business_potential": 14,
                "source_and_history": 8,
            },
            "scoring_version": "e2e-rule-v1",
            "explanation": "High qualification score: product demo request + Molecular Oncology alignment.",
            "data_completeness": 94,
            "source_service": "rule_based_fallback",
        },
        headers=mgr_headers,
    )
    assert qual_res.status_code == 201
    assert qual_res.json()["data"]["total_score"] == 92

    # 8. Representative recommendation is received
    rec_res = client.post("/api/v1/assignments/recommend", json={"lead_id": lead_id}, headers=mgr_headers)
    assert rec_res.status_code == 200
    top_rec = rec_res.json()["data"]["recommended_representative"]
    assert top_rec is not None
    assert top_rec["representative_id"] == rep_id
    assert top_rec["eligible"] is True

    # 9 & 10. Assignment is created, Manager approves assignment, and Assignment is stored
    asn_create = client.post(
        "/api/v1/assignments",
        json={"lead_id": lead_id, "representative_id": rep_id},
        headers=mgr_headers,
    )
    assert asn_create.status_code == 201
    asn_id = asn_create.json()["data"]["id"]

    asn_approve = client.post(f"/api/v1/assignments/{asn_id}/approve", headers=mgr_headers)
    assert asn_approve.status_code == 200
    assert asn_approve.json()["data"]["assignment_status"] == "Approved"

    # 11. Opportunity is created (and stakeholder linked)
    opp_res = client.post(
        "/api/v1/opportunities",
        json={
            "lead_id": lead_id,
            "organization_id": org_id,
            "assigned_rep_id": rep_id,
            "title": "ABC Hospital — OncoTrack NGS Suite",
            "therapeutic_area": "Oncology",
            "product_interest": "OncoTrack Comprehensive NGS Assay Suite",
            "stage": "Meeting Scheduled",
            "estimated_value_lakhs": "85.00",
        },
        headers=rep_headers,
    )
    assert opp_res.status_code == 201
    opp_id = opp_res.json()["data"]["id"]

    sh_res = client.post(
        f"/api/v1/opportunities/{opp_id}/stakeholders",
        json={
            "opportunity_id": opp_id,
            "organization_id": org_id,
            "contact_id": contact_id,
            "stakeholder_role": "Clinical Decision Maker",
            "influence_level": "High",
        },
        headers=rep_headers,
    )
    assert sh_res.status_code == 201

    # 12. Follow-up task is created
    task_res = client.post(
        "/api/v1/tasks",
        json={
            "title": "Conduct Tumour Board Wet-Run Demo with Dr. Deshmukh",
            "task_type": "Demonstration",
            "priority": "Hot",
            "due_date": "2026-12-05",
            "lead_id": lead_id,
            "opportunity_id": opp_id,
            "assigned_rep_id": rep_id,
            "assigned_user_id": rep_user_id,
        },
        headers=rep_headers,
    )
    assert task_res.status_code == 201

    # 13. Activity is recorded
    act_res = client.post(
        "/api/v1/activities",
        json={
            "activity_type": "Meeting",
            "lead_id": lead_id,
            "opportunity_id": opp_id,
            "subject": "Shared NABL Validation Package",
            "summary": "Confirmed sample turnaround time <5 days with Molecular Oncology lab.",
            "outcome": "Demo Confirmed",
        },
        headers=rep_headers,
    )
    assert act_res.status_code == 201

    # 14. Notification is generated for the assigned representative
    rep_notifs = client.get("/api/v1/notifications", headers=rep_headers)
    assert rep_notifs.status_code == 200
    assert rep_notifs.json()["meta"]["total"] >= 2

    # 15. Audit history is recorded
    audit_res = client.get(f"/api/v1/audit/logs?entity_id={lead_id}", headers=admin_headers)
    assert audit_res.status_code == 200
    assert len(audit_res.json()["data"]) >= 1

    # 16. Analytics reflect the updated records
    analytics_res = client.get("/api/v1/analytics/overview", headers=mgr_headers)
    assert analytics_res.status_code == 200
    overview = analytics_res.json()["data"]
    assert overview["total_leads"] >= 1
    assert overview["active_opportunities"] >= 1
    assert overview["pipeline_value_lakhs"] >= 85.0
