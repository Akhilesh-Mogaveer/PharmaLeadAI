def _get_admin_headers(client):
    pw = "Phase2AdminPassword123!"
    client.post(
        "/api/v1/auth/register",
        json={"email": "p2_admin@pharmalead.in", "full_name": "Phase 2 Admin", "password": pw, "role_name": "Administrator"},
    )
    login_res = client.post("/api/v1/auth/login", json={"email": "p2_admin@pharmalead.in", "password": pw})
    assert login_res.status_code == 200
    token = login_res.json()["data"]["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_evidence_graph_and_trust_verification_endpoints(client):
    headers = _get_admin_headers(client)

    # 1. Create Organization
    org_res = client.post(
        "/api/v1/organizations",
        json={
            "name": "Tata Memorial Cancer Hospital",
            "registration_number": "TATA-MH-MUM-901",
            "entity_type": "Multispecialty Hospital",
            "city": "Mumbai",
            "state": "Maharashtra",
        },
        headers=headers,
    )
    assert org_res.status_code == 201
    org_id = org_res.json()["data"]["id"]

    # 2. Create Contact
    contact_res = client.post(
        "/api/v1/contacts",
        json={
            "organization_id": org_id,
            "full_name": "Dr. Shripad Banavali",
            "job_title": "Director of Medical Oncology",
            "email": "shripad@tatamemorial-test.in",
            "consent_status": "Granted",
            "preferred_channel": "Email",
        },
        headers=headers,
    )
    assert contact_res.status_code == 201
    contact_id = contact_res.json()["data"]["id"]

    # 3. Create Lead
    lead_res = client.post(
        "/api/v1/leads",
        json={
            "organization_id": org_id,
            "primary_contact_id": contact_id,
            "entity_type": "Multispecialty Hospital",
            "therapeutic_area": "Oncology",
            "product_interest": "OncoTrack Comprehensive NGS Assay Suite",
            "city": "Mumbai",
            "estimated_potential_lakhs": "95.00",
            "purchase_intent": "High - Immediate Evaluation",
        },
        headers=headers,
    )
    assert lead_res.status_code == 201
    lead_id = lead_res.json()["data"]["id"]

    # 4. Test Evidence Graph endpoint
    graph_res = client.get(f"/api/v1/leads/{lead_id}/evidence-graph", headers=headers)
    assert graph_res.status_code == 200
    graph_data = graph_res.json()["data"]
    assert (graph_data.get("leadId") or graph_data.get("lead_id")) == lead_id
    assert len(graph_data["nodes"]) >= 2
    assert any(n["entityType"] == "Organization" for n in graph_data["nodes"])
    assert any(n["entityType"] == "Contact" for n in graph_data["nodes"])

    # 5. Test Phase 3 Verification endpoint
    verify_res = client.post(f"/api/v1/leads/{lead_id}/verify", headers=headers)
    assert verify_res.status_code == 200
    v_data = verify_res.json()["data"]
    assert "verification_trust_score" in v_data
    assert 0 <= v_data["verification_trust_score"] <= 100
    assert v_data["verification_tier"] in ("VERIFIED", "UNVERIFIED", "SUSPICIOUS")


def test_predictive_ml_and_risk_screening_endpoints(client):
    headers = _get_admin_headers(client)

    org_res = client.post(
        "/api/v1/organizations",
        json={
            "name": "Apollo Proton Cancer Centre",
            "registration_number": "APOLLO-CHE-PRT-01",
            "entity_type": "Multispecialty Hospital",
            "city": "Chennai",
            "state": "Tamil Nadu",
        },
        headers=headers,
    )
    org_id = org_res.json()["data"]["id"]

    lead_res = client.post(
        "/api/v1/leads",
        json={
            "organization_id": org_id,
            "entity_type": "Multispecialty Hospital",
            "therapeutic_area": "Oncology",
            "city": "Chennai",
            "estimated_potential_lakhs": "120.00",
            "purchase_intent": "High - Immediate Evaluation",
        },
        headers=headers,
    )
    lead_id = lead_res.json()["data"]["id"]

    # 1. Phase 6: ML Conversion Forecast Endpoint
    forecast_res = client.post(
        "/api/v1/predictions/lead-conversion",
        json={"lead_id": lead_id},
        headers=headers,
    )
    assert forecast_res.status_code == 200
    f_data = forecast_res.json()["data"]
    assert 0.0 <= f_data["conversionProbability"] <= 1.0
    assert f_data["predictionTier"] in ("High", "Moderate", "Low")
    assert len(f_data["topDrivers"]) >= 1

    # 2. Phase 8: Pharmaceutical Fraud & Procurement Risk Screening Endpoint
    risk_res = client.post(
        "/api/v1/predictions/risk-screening",
        json={"lead_id": lead_id},
        headers=headers,
    )
    assert risk_res.status_code == 200
    r_data = risk_res.json()["data"]
    assert r_data["complianceRiskLevel"] in ("LOW", "MODERATE", "HIGH")
    assert r_data["reviewPriorityQueue"] in ("ROUTINE", "REVIEW", "URGENT_INVESTIGATION")
    assert isinstance(r_data["flaggedSignals"], list)


def test_pagination_and_filtering_across_resources(client):
    headers = _get_admin_headers(client)

    # Test paginated organizations
    orgs_res = client.get("/api/v1/organizations?page=1&page_size=5", headers=headers)
    assert orgs_res.status_code == 200
    assert "meta" in orgs_res.json()
    assert orgs_res.json()["meta"]["page"] == 1
    assert orgs_res.json()["meta"]["page_size"] == 5

    # Test paginated leads
    leads_res = client.get("/api/v1/leads?page=1&page_size=5&sort_by=created_at&sort_dir=desc", headers=headers)
    assert leads_res.status_code == 200
    assert "meta" in leads_res.json()
    assert leads_res.json()["meta"]["page"] == 1

    # Test paginated opportunities
    opps_res = client.get("/api/v1/opportunities?page=1&page_size=5", headers=headers)
    assert opps_res.status_code == 200
    assert "meta" in opps_res.json()

    # Test paginated assignments
    asns_res = client.get("/api/v1/assignments?page=1&page_size=5", headers=headers)
    assert asns_res.status_code == 200
    assert "meta" in asns_res.json()
