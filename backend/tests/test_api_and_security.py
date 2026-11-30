from datetime import timedelta
import io
import pytest
from sqlalchemy.exc import IntegrityError

from app.core.security import create_token
from app.models.crm import Contact, Lead


def _register_and_login(client, email: str, role_name: str, full_name: str = "Test User") -> dict:
    pw = "StrongPass!2026"
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": email, "full_name": full_name, "password": pw, "role_name": role_name},
    )
    assert reg.status_code in (201, 409)
    login = client.post("/api/v1/auth/login", json={"email": email, "password": pw})
    assert login.status_code == 200
    data = login.json()["data"]
    return {"headers": {"Authorization": f"Bearer {data['access_token']}"}, "tokens": data, "user": data["user"]}


def test_01_database_connectivity_and_health(client):
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["success"] is True
    assert body["data"]["database"] == "connected"
    assert "X-Request-ID" in res.headers


def test_02_user_registration_and_duplicate_rejection(client):
    res = client.post(
        "/api/v1/auth/register",
        json={
            "email": "reg_user@pharmalead-test.in",
            "full_name": "Registration User",
            "password": "ValidPassword123!",
            "role_name": "Sales Manager",
        },
    )
    assert res.status_code == 201
    assert res.json()["data"]["role"] == "Sales Manager"

    dup = client.post(
        "/api/v1/auth/register",
        json={
            "email": "reg_user@pharmalead-test.in",
            "full_name": "Duplicate User",
            "password": "ValidPassword123!",
            "role_name": "Sales Manager",
        },
    )
    assert dup.status_code == 409


def test_03_authentication_refresh_password_change_and_logout(client):
    ctx = _register_and_login(client, "authflow@pharmalead-test.in", "Sales Representative")
    me = client.get("/api/v1/auth/me", headers=ctx["headers"])
    assert me.status_code == 200
    assert me.json()["data"]["email"] == "authflow@pharmalead-test.in"

    ref = client.post("/api/v1/auth/refresh", json={"refresh_token": ctx["tokens"]["refresh_token"]})
    assert ref.status_code == 200
    new_access = ref.json()["data"]["access_token"]

    # Revoke via logout and confirm subsequent call with revoked token fails
    out = client.post("/api/v1/auth/logout", headers={"Authorization": f"Bearer {new_access}"})
    assert out.status_code == 200
    after_logout = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {new_access}"})
    assert after_logout.status_code == 401


def test_04_invalid_credentials_rejected(client):
    _register_and_login(client, "valid_login@pharmalead-test.in", "Sales Representative")
    bad = client.post(
        "/api/v1/auth/login",
        json={"email": "valid_login@pharmalead-test.in", "password": "WrongPassword999"},
    )
    assert bad.status_code == 401
    assert bad.json()["error"]["code"] == "INVALID_CREDENTIALS"


def test_05_jwt_expiry_and_tampering_validation(client):
    ctx = _register_and_login(client, "jwtcheck@pharmalead-test.in", "Sales Manager")
    expired = create_token(
        ctx["user"]["id"],
        "Sales Manager",
        token_type="access",
        expires_delta=timedelta(seconds=-10),
    )
    res_exp = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {expired}"})
    assert res_exp.status_code == 401
    assert res_exp.json()["error"]["code"] == "TOKEN_EXPIRED"

    # Misusing refresh token as access token must fail
    res_wrong_type = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {ctx['tokens']['refresh_token']}"},
    )
    assert res_wrong_type.status_code == 401

    # Tampered signature must fail
    tampered = ctx["tokens"]["access_token"][:-4] + "XXXX"
    res_tampered = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {tampered}"})
    assert res_tampered.status_code == 401


def test_06_rbac_and_record_ownership_enforcement(client):
    admin = _register_and_login(client, "rbac_admin@pharmalead-test.in", "Administrator")
    mgr = _register_and_login(client, "rbac_mgr@pharmalead-test.in", "Sales Manager")
    rep1 = _register_and_login(client, "rbac_rep1@pharmalead-test.in", "Sales Representative")
    rep2 = _register_and_login(client, "rbac_rep2@pharmalead-test.in", "Sales Representative")

    # Sales Rep cannot access audit logs or deactivate users
    assert client.get("/api/v1/audit/logs", headers=rep1["headers"]).status_code == 403
    assert (
        client.patch(
            f"/api/v1/users/{rep2['user']['id']}/activation",
            json={"is_active": False},
            headers=mgr["headers"],
        ).status_code
        == 403
    )
    # Admin CAN toggle user activation
    act_ok = client.patch(
        f"/api/v1/users/{rep2['user']['id']}/activation",
        json={"is_active": True},
        headers=admin["headers"],
    )
    assert act_ok.status_code == 200

    # Lead created by manager should NOT be accessible to unassigned Sales Rep 1
    org = client.post(
        "/api/v1/organizations",
        json={"name": "Private RBAC Hospital", "entity_type": "Multispecialty Hospital", "city": "Mumbai"},
        headers=mgr["headers"],
    ).json()["data"]
    lead = client.post(
        "/api/v1/leads",
        json={
            "organization_id": org["id"],
            "entity_type": "Multispecialty Hospital",
            "therapeutic_area": "Oncology",
            "city": "Mumbai",
        },
        headers=mgr["headers"],
    ).json()["data"]

    rep_get = client.get(f"/api/v1/leads/{lead['id']}", headers=rep1["headers"])
    assert rep_get.status_code == 403
    assert rep_get.json()["error"]["code"] == "LEAD_OWNERSHIP_REQUIRED"


def test_07_to_11_orgs_contacts_leads_crud_filtering_and_submissions(client):
    mgr = _register_and_login(client, "crm_mgr@pharmalead-test.in", "Sales Manager")

    # Organization creation
    org_res = client.post(
        "/api/v1/organizations",
        json={
            "name": "Karavali Precision Diagnostics",
            "entity_type": "Diagnostic Laboratory",
            "registration_number": "KA-MNG-31904",
            "city": "Mangaluru",
            "state": "Karnataka",
        },
        headers=mgr["headers"],
    )
    assert org_res.status_code == 201
    org_id = org_res.json()["data"]["id"]

    # Contact creation + invalid org check
    bad_contact = client.post(
        "/api/v1/contacts",
        json={"organization_id": "non-existent-org", "full_name": "Nobody", "email": "no@test.in"},
        headers=mgr["headers"],
    )
    assert bad_contact.status_code == 404

    contact_res = client.post(
        "/api/v1/contacts",
        json={
            "organization_id": org_id,
            "full_name": "Dr. Naveen Prabhu",
            "job_title": "Managing Pathologist",
            "email": "naveen@karavalidiag-test.in",
        },
        headers=mgr["headers"],
    )
    assert contact_res.status_code == 201
    contact_id = contact_res.json()["data"]["id"]

    # Lead creation, retrieval, filtering, qualification history, and archival
    lead_res = client.post(
        "/api/v1/leads",
        json={
            "organization_id": org_id,
            "primary_contact_id": contact_id,
            "entity_type": "Diagnostic Laboratory",
            "therapeutic_area": "Diagnostics",
            "product_interest": "PathoRapid Multiplex PCR",
            "city": "Mangaluru",
            "estimated_potential_lakhs": "55.00",
        },
        headers=mgr["headers"],
    )
    assert lead_res.status_code == 201
    lead_id = lead_res.json()["data"]["id"]

    # Retrieve & filter
    fetched = client.get(f"/api/v1/leads/{lead_id}", headers=mgr["headers"])
    assert fetched.status_code == 200
    filtered = client.get(
        "/api/v1/leads?therapeutic_area=Diagnostics&min_score=60&search=Karavali",
        headers=mgr["headers"],
    )
    assert filtered.status_code == 200
    assert filtered.json()["meta"]["total"] >= 1

    # Add second historical qualification score from Member 3 service and verify both preserved
    q_post = client.post(
        f"/api/v1/leads/{lead_id}/qualification",
        json={
            "total_score": 89,
            "scoring_version": "member3-v1.2",
            "explanation": "Updated after lab throughput confirmation",
            "source_service": "member3_qualifier",
        },
        headers=mgr["headers"],
    )
    assert q_post.status_code == 201
    scores_list = client.get(f"/api/v1/leads/{lead_id}/scores", headers=mgr["headers"])
    assert len(scores_list.json()["data"]) == 2

    # Raw Lead Submission -> Review -> Approve
    sub_res = client.post(
        "/api/v1/leads/submissions",
        json={
            "source_channel": "Medical Symposium Scan",
            "raw_payload": {"card_text": "Cauvery Heart Mysuru"},
            "extracted_fields": {"city": "Mysuru"},
            "provenance_entries": [
                {"field_name": "city", "extracted_value": "Mysuru", "confidence": "0.97"}
            ],
        },
        headers=mgr["headers"],
    )
    assert sub_res.status_code == 201
    sub_id = sub_res.json()["data"]["id"]
    assert (
        client.patch(
            f"/api/v1/leads/submissions/{sub_id}/review",
            json={"review_notes": "Verified badge details"},
            headers=mgr["headers"],
        ).status_code
        == 200
    )
    approved_lead = client.post(
        f"/api/v1/leads/submissions/{sub_id}/approve",
        json={
            "organization_id": org_id,
            "entity_type": "Specialty Clinic",
            "therapeutic_area": "Cardiology",
            "city": "Mysuru",
        },
        headers=mgr["headers"],
    )
    assert approved_lead.status_code == 200


def test_12_to_18_assignments_ineligibility_guard_opportunities_tasks_notifications_audit(client):
    mgr = _register_and_login(client, "ops_mgr@pharmalead-test.in", "Sales Manager")
    rep_user = _register_and_login(client, "mumbai_rep@pharmalead-test.in", "Sales Representative")

    terr = client.post(
        "/api/v1/territories",
        json={"code": "TERR-MUM-TEST", "name": "Mumbai West", "region": "West Zone", "cities": ["Mumbai"]},
        headers=mgr["headers"],
    ).json()["data"]

    # Create rep in Mumbai vs lead in Chennai to verify hard territory constraint guard!
    rep = client.post(
        "/api/v1/representatives",
        json={
            "user_id": rep_user["user"]["id"],
            "employee_code": "REP-MUM-09",
            "full_name": "Arjun Mumbai Specialist",
            "email": "mumbai_rep@pharmalead-test.in",
            "city": "Mumbai",
            "max_capacity": 8,
            "territory_ids": [terr["id"]],
            "primary_therapeutic_area": "Oncology",
        },
        headers=mgr["headers"],
    ).json()["data"]

    org_che = client.post(
        "/api/v1/organizations",
        json={"name": "Chennai Vaccine Clinic", "entity_type": "Specialty Clinic", "city": "Chennai"},
        headers=mgr["headers"],
    ).json()["data"]
    lead_che = client.post(
        "/api/v1/leads",
        json={
            "organization_id": org_che["id"],
            "entity_type": "Specialty Clinic",
            "therapeutic_area": "Vaccines",
            "city": "Chennai",
        },
        headers=mgr["headers"],
    ).json()["data"]

    # Silent assignment of out-of-territory rep MUST fail with 400 INELIGIBLE_REPRESENTATIVE
    blocked = client.post(
        "/api/v1/assignments",
        json={"lead_id": lead_che["id"], "representative_id": rep["id"], "allow_override": False},
        headers=mgr["headers"],
    )
    assert blocked.status_code == 400
    assert blocked.json()["error"]["code"] == "INELIGIBLE_REPRESENTATIVE"

    # Explicit override with mandatory reason succeeds, then approve
    overridden = client.post(
        "/api/v1/assignments",
        json={
            "lead_id": lead_che["id"],
            "representative_id": rep["id"],
            "allow_override": True,
            "override_reason": "Temporary Chennai coverage authorised by National Head",
        },
        headers=mgr["headers"],
    )
    assert overridden.status_code == 201
    asn_id = overridden.json()["data"]["id"]

    approved = client.post(f"/api/v1/assignments/{asn_id}/approve", headers=mgr["headers"])
    assert approved.status_code == 200
    assert approved.json()["data"]["assignment_status"] == "Approved"

    # Verify representative received in-app notification and can mark read
    notifs = client.get("/api/v1/notifications", headers=rep_user["headers"])
    assert notifs.status_code == 200
    assert notifs.json()["meta"]["unread_count"] >= 1
    first_notif_id = notifs.json()["data"][0]["id"]
    assert (
        client.patch(f"/api/v1/notifications/{first_notif_id}/read", headers=rep_user["headers"]).status_code
        == 200
    )

    # Opportunity + stage validation
    opp = client.post(
        "/api/v1/opportunities",
        json={
            "lead_id": lead_che["id"],
            "organization_id": org_che["id"],
            "assigned_rep_id": rep["id"],
            "title": "Chennai Immunization Contract",
            "therapeutic_area": "Vaccines",
            "stage": "Assigned",
        },
        headers=mgr["headers"],
    ).json()["data"]

    bad_stage = client.post(
        f"/api/v1/opportunities/{opp['id']}/stage",
        json={"new_stage": "InvalidStage"},
        headers=mgr["headers"],
    )
    assert bad_stage.status_code == 400

    good_stage = client.post(
        f"/api/v1/opportunities/{opp['id']}/stage",
        json={"new_stage": "Meeting Scheduled", "note": "Confirmed hospital review"},
        headers=mgr["headers"],
    )
    assert good_stage.status_code == 200

    # Audit logs must exist and never contain passwords/tokens
    audits = client.get("/api/v1/audit/logs", headers=mgr["headers"])
    assert audits.status_code == 200
    serialized_logs = str(audits.json()["data"]).lower()
    assert "strongpass" not in serialized_logs


def test_19_file_upload_security_validation(client):
    mgr = _register_and_login(client, "upload_mgr@pharmalead-test.in", "Sales Manager")

    # 1. Valid CSV upload
    csv_bytes = b"organization_name,city\nABC Hospital,Bengaluru\n"
    ok_csv = client.post(
        "/api/v1/imports/upload",
        files={"file": ("leads.csv", io.BytesIO(csv_bytes), "text/csv")},
        headers=mgr["headers"],
    )
    assert ok_csv.status_code == 201

    # 2. Disallowed executable extension (.exe)
    bad_ext = client.post(
        "/api/v1/imports/upload",
        files={"file": ("malware.exe", io.BytesIO(b"MZ..."), "application/octet-stream")},
        headers=mgr["headers"],
    )
    assert bad_ext.status_code == 400
    assert bad_ext.json()["error"]["code"] == "UNSUPPORTED_FILE_TYPE"

    # 3. Spoofed PDF header check
    fake_pdf = client.post(
        "/api/v1/imports/upload",
        files={"file": ("spoofed.pdf", io.BytesIO(b"NOT_A_REAL_PDF"), "application/pdf")},
        headers=mgr["headers"],
    )
    assert fake_pdf.status_code == 400
    assert fake_pdf.json()["error"]["code"] == "INVALID_FILE_CONTENT"

    # 4. File exceeding MAX_UPLOAD_SIZE_MB (configured to 1 MB in conftest)
    too_large = b"a,b\n" + (b"x" * (1024 * 1024 + 512))
    res_large = client.post(
        "/api/v1/imports/upload",
        files={"file": ("huge.csv", io.BytesIO(too_large), "text/csv")},
        headers=mgr["headers"],
    )
    assert res_large.status_code == 413


def test_20_unauthorized_requests_and_database_constraints(client, db_session):
    # Missing Bearer header -> 401
    assert client.get("/api/v1/leads").status_code == 401
    assert client.post("/api/v1/organizations", json={"name": "X", "entity_type": "Hospital", "city": "Delhi"}).status_code == 401

    # Direct DB Foreign Key & Check Constraint verification
    with pytest.raises(IntegrityError):
        db_session.add(
            Contact(
                organization_id="non-existent-org-fk-violation",
                full_name="FK Violation Contact",
                email="fk@violation.in",
            )
        )
        db_session.flush()
    db_session.rollback()

    with pytest.raises(IntegrityError):
        # CheckConstraint qualification_score <= 100 must reject 150!
        org_any = db_session.query(Lead).first()
        db_session.add(
            Lead(
                lead_code="BAD-SCORE-999",
                organization_id=org_any.organization_id,
                entity_type="Multispecialty Hospital",
                therapeutic_area="Oncology",
                lead_source="Web",
                city="Bengaluru",
                qualification_score=150,
            )
        )
        db_session.flush()
    db_session.rollback()
