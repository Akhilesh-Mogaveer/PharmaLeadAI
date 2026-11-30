from tests.test_api_and_security import _register_and_login


def test_21_compliance_consents_and_approved_content_gate(client):
    mgr = _register_and_login(client, "comp_mgr@pharmalead-test.in", "Sales Manager")
    rep = _register_and_login(client, "comp_rep@pharmalead-test.in", "Sales Representative")

    # Submit draft containing unqualified clinical guarantee -> auto-blocked
    draft_res = client.post(
        "/api/v1/compliance/approved-content",
        json={
            "subject": "OncoTrack Proposal",
            "body": "Our panel offers a 100% guarantee of superiority.",
        },
        headers=rep["headers"],
    )
    assert draft_res.status_code == 201
    content = draft_res.json()["data"]
    assert content["status"] == "Blocked - Pending Review"

    # Sales Rep cannot approve compliance content (403)
    rep_review = client.patch(
        f"/api/v1/compliance/approved-content/{content['id']}/review",
        json={"status": "Approved", "review_notes": "Self-approve attempt"},
        headers=rep["headers"],
    )
    assert rep_review.status_code == 403

    # Sales Manager remediates and approves
    mgr_review = client.patch(
        f"/api/v1/compliance/approved-content/{content['id']}/review",
        json={
            "status": "Approved",
            "body": "Please find our CDSCO-cleared OncoTrack validation summary.",
            "review_notes": "Removed superlative claim.",
        },
        headers=mgr["headers"],
    )
    assert mgr_review.status_code == 200
    assert mgr_review.json()["data"]["status"] == "Approved"


def test_22_predictions_risk_flags_scenarios_and_swagger_docs(client):
    mgr = _register_and_login(client, "pred_mgr@pharmalead-test.in", "Sales Manager")

    pred = client.post(
        "/api/v1/predictions/results",
        json={
            "model_name": "heuristic_propensity",
            "model_version": "0.1.0-demo",
            "prediction_value": "0.7400",
            "is_demonstration": True,
        },
        headers=mgr["headers"],
    )
    assert pred.status_code == 201
    assert pred.json()["data"]["is_demonstration"] is True

    preds_get = client.get("/api/v1/predictions/opportunities", headers=mgr["headers"])
    assert preds_get.status_code == 200

    scen = client.post(
        "/api/v1/integrations/scenarios",
        json={
            "name": "South Zone Oncology Capacity Simulation",
            "scenario_type": "territory_rebalance",
            "parameters": {"add_reps": 1},
            "results": {"sla_improvement_pct": 18},
            "is_demonstration": True,
        },
        headers=mgr["headers"],
    )
    assert scen.status_code == 201

    contracts = client.get("/api/v1/integrations/contracts", headers=mgr["headers"])
    assert contracts.status_code == 200
    assert "member_1_frontend" in contracts.json()["data"]

    # Verify Swagger UI & OpenAPI JSON endpoints
    assert client.get("/docs").status_code == 200
    openapi = client.get("/openapi.json")
    assert openapi.status_code == 200
    assert "/api/v1/leads" in openapi.json()["paths"]


def test_23_api_and_apiv1_dual_route_unification(client):
    """Verify Stage 2 backend route unification: both /api and /api/v1 routes resolve identically."""
    # Health checks
    h1 = client.get("/health")
    assert h1.status_code == 200
    assert h1.json()["success"] is True

    h2 = client.get("/api/health")
    assert h2.status_code == 200
    assert h2.json()["success"] is True

    # OpenAPI schema check
    openapi = client.get("/openapi.json").json()
    paths = openapi["paths"]

    # Verify both /api/v1 and /api routes are registered
    assert "/api/v1/leads" in paths
    assert "/api/leads" in paths
    assert "/api/v1/assignments/recommend" in paths
    assert "/api/assignments/recommend" in paths
    assert "/api/v1/opportunities" in paths
    assert "/api/opportunities" in paths
    assert "/api/v1/representatives" in paths
    assert "/api/representatives" in paths
    assert "/api/v1/territories" in paths
    assert "/api/territories" in paths

    # Functional call check with authenticated user
    mgr = _register_and_login(client, "dual_mgr@pharmalead-test.in", "Sales Manager")
    res_v1 = client.get("/api/v1/leads", headers=mgr["headers"])
    res_api = client.get("/api/leads", headers=mgr["headers"])
    assert res_v1.status_code == 200
    assert res_api.status_code == 200
    assert res_v1.json()["success"] is True
    assert res_api.json()["success"] is True

