"""
End-to-End Validation for PharmaLead AI World-Class Transformation Backend Capabilities:
- Document/Card extraction with field provenance & uncertain field review flags
- Multi-signal duplicate & multi-campus branch detection
- Explainable qualification override with RBAC & immutable audit trail
- Assignment eligibility, why-this-rep explanation, and concurrent conflict guard
- Transparent rule-based predictive risk intelligence
- Record-grounded 10-workflow Copilot with explicit missing-fact disclosure
- Reproducible ABC Multispecialty Hospital demonstration session & reset
"""


def test_demo_session_extraction_duplicates_override_copilot_and_reset(client):
    # 1. Issue non-production demo session for Sales Manager
    sess = client.post("/api/v1/demo/session", json={"role_name": "Sales Manager"})
    assert sess.status_code == 200
    mgr_token = sess.json()["data"]["access_token"]
    mgr_headers = {"Authorization": f"Bearer {mgr_token}"}
    assert sess.json()["data"]["dataset_summary"]["leads_count"] >= 3

    # Also issue Sales Rep session to verify RBAC blocks unauthorized overrides
    rep_sess = client.post("/api/v1/demo/session", json={"role_name": "Sales Representative"})
    assert rep_sess.status_code == 200
    rep_headers = {"Authorization": f"Bearer {rep_sess.json()['data']['access_token']}"}

    # 2. Extract structured lead + provenance from raw oncology conference card text
    card_text = (
        "Organization: ABC Multispecialty Hospital - North Oncology Wing\n"
        "Contact: Dr. Arvind Deshmukh | Head of Molecular Oncology\n"
        "Email: a.deshmukh@abcmultispecialty-demo.in | Phone: +91 80 4129 8800\n"
        "Bengaluru, Karnataka | Product: OncoTrack Comprehensive NGS Assay Suite\n"
        "Estimated value: Rs. 85 Lakhs | Consent: Granted"
    )
    ext_res = client.post(
        "/api/v1/imports/extract",
        json={"raw_text": card_text, "source_channel": "Business Card Scan"},
        headers=mgr_headers,
    )
    assert ext_res.status_code == 201
    ext_data = ext_res.json()["data"]
    assert ext_data["requires_human_review"] is True
    assert ext_data["extracted_fields"]["therapeutic_area"] == "Oncology"
    assert ext_data["extracted_fields"]["city"] == "Bengaluru"
    assert len(ext_data["provenance_entries"]) >= 8
    assert all(p["verified_by_human"] is False for p in ext_data["provenance_entries"])

    # 3. Multi-signal duplicate check against ABC Multispecialty Hospital
    dup_res = client.post(
        "/api/v1/leads/duplicates/check",
        json={
            "organization_name": "ABC Multispecialty Hospital — North Wing",
            "contact_email": "a.deshmukh@abcmultispecialty-demo.in",
            "contact_phone": "+91 80 4129 8800",
            "city": "Bengaluru",
        },
        headers=mgr_headers,
    )
    assert dup_res.status_code == 200
    matches = dup_res.json()["data"]["matches"]
    assert len(matches) >= 1
    assert matches[0]["similarity_pct"] >= 90
    assert matches[0]["auto_merged"] is False

    # 4. Qualification override: Sales Rep blocked (403), Sales Manager succeeds (201)
    leads_list = client.get("/api/v1/leads", headers=mgr_headers).json()["data"]
    abc_lead = next(l for l in leads_list if l["lead_code"] == "LEAD-1001")

    forbidden_override = client.post(
        f"/api/v1/leads/{abc_lead['id']}/qualification/override",
        json={"new_score": 95, "new_priority": "Hot", "reason": "Rep attempt"},
        headers=rep_headers,
    )
    assert forbidden_override.status_code == 403

    allowed_override = client.post(
        f"/api/v1/leads/{abc_lead['id']}/qualification/override",
        json={
            "new_score": 96,
            "new_priority": "Hot",
            "reason": "Verified NABL molecular lab expansion budget by Regional Manager.",
        },
        headers=mgr_headers,
    )
    assert allowed_override.status_code == 201
    assert allowed_override.json()["data"]["total_score"] == 96

    # 5. Assignment recommendation includes why_this_representative breakdown
    vidhana_lead = next(l for l in leads_list if l["lead_code"] == "LEAD-1002")
    rec_res = client.post(
        "/api/v1/assignments/recommend",
        json={"lead_id": vidhana_lead["id"]},
        headers=mgr_headers,
    )
    assert rec_res.status_code == 200
    top_rep = rec_res.json()["data"]["recommended_representative"]
    assert top_rep["eligible"] is True
    assert "why_this_representative" in top_rep
    assert "territory_match" in top_rep["why_this_representative"]

    # 6. Predictive Opportunity Intelligence explicitly discloses rule-based mode
    pred_intel = client.get("/api/v1/predictions/intelligence", headers=mgr_headers)
    assert pred_intel.status_code == 200
    intel_data = pred_intel.json()["data"]
    assert intel_data["ml_model_trained"] is False
    assert len(intel_data["opportunity_assessments"]) >= 1

    # 7. Grounded Copilot query for ABC Multispecialty Hospital meeting brief
    cop_res = client.post(
        "/api/v1/copilot/query",
        json={"query": "Prepare a meeting brief and follow-up draft for ABC Multispecialty Hospital", "lead_id": abc_lead["id"]},
        headers=mgr_headers,
    )
    assert cop_res.status_code == 200
    cop_data = cop_res.json()["data"]
    assert "LEAD-1001" in cop_data["referenced_ids"]
    assert cop_data["email_draft"] is not None
    assert cop_data["email_draft"]["consent_verified"] is True

    # 8. Demo Reset restores clean reproducible state
    reset_res = client.post("/api/v1/demo/reset")
    assert reset_res.status_code == 200
    assert reset_res.json()["data"]["leads_count"] == 3
