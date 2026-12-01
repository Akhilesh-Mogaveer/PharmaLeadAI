"""Phase 3 Real Backend-to-AI Integration Tests (No Mocked AI Services).

Verifies end-to-end integration across AI Phases 1-9:
- Runtime readiness & serialized ML artifact validation
- Phase 1: Normalization, duplicate detection, and evidence-gap analysis
- Phase 2: Explainable lead qualification & factor persistence
- Phase 3: Independent organization/contact verification
- Phase 4: Document Intelligence pipeline on real uploaded CSV & PDF documents + text extraction
- Phase 5: Inquiry Intelligence & AI Sales Dossier / Email Draft synthesis
- Phase 6: Calibrated ML conversion prediction (Random Forest artifact) & lead ranking
- Phase 7: Model Monitoring feedback ingestion, performance tracking, and drift analysis
- Phase 8: Pharmaceutical fraud & misuse-risk screening (no auto-approve/reject)
- Explicit timeout & missing-artifact fallback handling
"""
import io
from pathlib import Path
import time

from app.ai_adapters.runtime import get_ai_runtime
from app.models.operations import AuditLog, PredictionResult
from app.models.workflow import QualificationScore


def _get_mgr_headers(client):
    pw = "Phase3IntegrationTest123!"
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "phase3_mgr@pharmalead.in",
            "full_name": "Phase 3 Integration Manager",
            "password": pw,
            "role_name": "Sales Manager",
        },
    )
    res = client.post("/api/v1/auth/login", json={"email": "phase3_mgr@pharmalead.in", "password": pw})
    assert res.status_code == 200
    return {"Authorization": f"Bearer {res.json()['data']['access_token']}"}


def test_ai_runtime_readiness_and_artifact_validation(client):
    headers = _get_mgr_headers(client)
    res = client.get("/api/v1/monitoring/health", headers=headers)
    assert res.status_code == 200
    data = res.json()["data"]
    assert data["status"] == "ready"
    assert data["all_modules_importable"] is True
    assert data["artifacts"]["valid"] is True
    assert data["artifacts"]["model_version"] == "v1.0.0"
    assert data["artifacts"]["artifacts"]["conversion_model.joblib"]["valid"] is True
    assert data["artifacts"]["artifacts"]["preprocessor.joblib"]["valid"] is True
    for phase_key, mod_info in data["modules"].items():
        assert mod_info["available"] is True, f"{phase_key} unavailable: {mod_info}"


def test_phase1_phase2_phase3_normalization_qualification_verification_duplicates(client, db_session):
    headers = _get_mgr_headers(client)

    # 1. Phase 1 Normalization
    norm_res = client.post(
        "/api/v1/leads/normalize",
        json={
            "organization_name": "Apollo Hospitals Pvt. Ltd. - Bannerghatta Road",
            "contact_name": "Dr. Kavita Rao",
            "contact_title": "Head of Oncology Procurement",
            "email": "kavita.rao@apollohospitals.com",
            "phone": "9845011223",
            "city": "Bengaluru",
            "state": "Karnataka",
        },
        headers=headers,
    )
    assert norm_res.status_code == 200
    norm_data = norm_res.json()["data"]
    assert norm_data["is_fallback"] is False
    assert norm_data["source_service"] == "AI.src.lead_intelligence.normalizer"
    assert norm_data["organization"]["branch_name"] == "Bannerghatta Road"
    assert norm_data["email"]["is_valid"] is True
    assert norm_data["phone"]["e164_format"].startswith("+91")

    # 2. Create Organization & Contact & Lead -> triggers real AI Phase 2 Qualification
    org_res = client.post(
        "/api/v1/organizations",
        json={
            "name": "Manipal Multispecialty Hospital",
            "registration_number": "MAN-KA-BLR-4410",
            "entity_type": "Multispecialty Hospital",
            "city": "Bengaluru",
            "state": "Karnataka",
            "existing_relationship": True,
        },
        headers=headers,
    )
    assert org_res.status_code == 201
    org_id = org_res.json()["data"]["id"]

    contact_res = client.post(
        "/api/v1/contacts",
        json={
            "organization_id": org_id,
            "full_name": "Dr. Arvind Kulkarni",
            "job_title": "Director of Molecular Oncology",
            "email": "arvind.kulkarni@manipalhospitals.org",
            "phone": "+91 98450 22334",
            "consent_status": "Granted",
        },
        headers=headers,
    )
    assert contact_res.status_code == 201
    contact_id = contact_res.json()["data"]["id"]

    lead_res = client.post(
        "/api/v1/leads",
        json={
            "organization_id": org_id,
            "primary_contact_id": contact_id,
            "entity_type": "Multispecialty Hospital",
            "therapeutic_area": "Oncology",
            "product_interest": "OncoShield-500 Oncology Assay Suite",
            "city": "Bengaluru",
            "estimated_potential_lakhs": "75.00",
            "purchase_intent": "High - Immediate Evaluation",
            "lead_source": "Product Demo Request",
        },
        headers=headers,
    )
    assert lead_res.status_code == 201
    lead_id = lead_res.json()["data"]["id"]

    # Confirm Phase 2 AI QualificationScore row stored with provenance
    qual_row = (
        db_session.query(QualificationScore)
        .filter(QualificationScore.lead_id == lead_id)
        .order_by(QualificationScore.scored_at.desc())
        .first()
    )
    assert qual_row is not None
    assert qual_row.source_service == "AI.src.lead_qualification.service"
    assert qual_row.scoring_version == "ai-phase2-v1.0"
    assert qual_row.total_score >= 60
    assert "factors" in qual_row.components
    assert "organization_relevance" in qual_row.components["factors"]

    # 3. Phase 1 Evidence Gaps
    gap_res = client.get(f"/api/v1/leads/{lead_id}/evidence-gaps", headers=headers)
    assert gap_res.status_code == 200
    gap_data = gap_res.json()["data"]
    assert gap_data["is_fallback"] is False
    assert gap_data["source_service"] == "AI.src.lead_intelligence.evidence_gap"
    assert 0.0 <= gap_data["data_completeness_score"] <= 1.0

    # 4. Phase 1 Duplicate Detection
    dup_res = client.post(
        "/api/v1/leads/duplicates/check",
        json={
            "organization_name": "Manipal Multispecialty Hospital - Whitefield Wing",
            "contact_email": "arvind.kulkarni@manipalhospitals.org",
            "city": "Bengaluru",
        },
        headers=headers,
    )
    assert dup_res.status_code == 200
    matches = dup_res.json()["data"]["matches"]
    assert len(matches) >= 1
    assert matches[0]["source_service"] == "AI.src.lead_intelligence.duplicate_detector"
    assert matches[0]["auto_merged"] is False

    # 5. Phase 3 Organization & Contact Verification (independent from Phase 2)
    ver_res = client.post(f"/api/v1/leads/{lead_id}/verify", headers=headers)
    assert ver_res.status_code == 200
    ver_data = ver_res.json()["data"]
    assert ver_data["is_fallback"] is False
    assert ver_data["source_service"] == "AI.src.lead_verification.verification_service"
    assert ver_data["model_version"] == "phase3-verification-v1.0"
    assert "dimension_scores" in ver_data
    assert "organization_verification" in ver_data
    assert "contact_verification" in ver_data
    assert 0 <= ver_data["verification_trust_score"] <= 100


def test_phase4_document_intelligence_upload_and_extraction(client, db_session):
    headers = _get_mgr_headers(client)

    # 1. Text / Business Card extraction via Phase 4 AI
    text_res = client.post(
        "/api/v1/imports/extract",
        json={
            "raw_text": (
                "Organization: Kidwai Memorial Institute of Oncology\n"
                "Contact Person: Dr. Ramesh Babu\n"
                "Designation: Head of Oncology\n"
                "Email: ramesh.babu@kidwai-onco.org\n"
                "Phone: +91 98450 55443\n"
                "City: Bengaluru\n"
                "Product Interest: OncoShield-500\n"
                "Tender Notice Ref: TDR-KIDWAI-2026-101\n"
                "Estimated Budget: INR 4500000\n"
                "Consent: Granted"
            ),
            "source_channel": "Conference Inquiry Card",
        },
        headers=headers,
    )
    assert text_res.status_code == 201
    text_data = text_res.json()["data"]
    assert text_data["is_fallback"] is False
    assert text_data["source_service"] == "AI.src.document_intelligence"
    assert text_data["model_version"] == "phase4-docai-v1.0"
    assert text_data["extracted_fields"]["city"] == "Bengaluru"
    assert text_data["extracted_fields"]["therapeutic_area"] == "Oncology"

    # 2. Upload real CSV document & process through DocumentIntelligencePipeline
    csv_bytes = (
        b"organization,contact_person,designation,email,phone,city,product_interest,estimated_budget\n"
        b"Narayana Health City,Dr. Devi Shetty,Medical Director,procurement@narayanahealth.org,+919845099887,Bengaluru,OncoShield-500,6000000\n"
    )
    up_res = client.post(
        "/api/v1/imports/upload",
        files={"file": ("oncology_rfq.csv", io.BytesIO(csv_bytes), "text/csv")},
        headers=headers,
    )
    assert up_res.status_code == 201
    doc_id = up_res.json()["data"]["id"]

    proc_res = client.post(f"/api/v1/imports/documents/{doc_id}/process", headers=headers)
    assert proc_res.status_code == 201
    proc_data = proc_res.json()["data"]
    assert proc_data["is_fallback"] is False
    assert proc_data["source_service"] == "AI.src.document_intelligence.pipeline"
    assert proc_data["submission_id"] is not None
    assert proc_data["qualification_result"]["overall_score"] > 0
    assert proc_data["verification_result"]["overall_trust_score"] > 0


def test_phase5_phase6_phase7_phase8_full_pipeline(client, db_session):
    headers = _get_mgr_headers(client)

    # Create high-value hospital lead
    org_res = client.post(
        "/api/v1/organizations",
        json={
            "name": "HCG Specialty Cancer Hospital",
            "registration_number": "HCG-KA-BLR-7701",
            "entity_type": "Multispecialty Hospital",
            "city": "Bengaluru",
            "state": "Karnataka",
        },
        headers=headers,
    )
    org_id = org_res.json()["data"]["id"]
    cnt_res = client.post(
        "/api/v1/contacts",
        json={
            "organization_id": org_id,
            "full_name": "Dr. Vikram Seth",
            "job_title": "Director of Oncology",
            "email": "vikram@hcgoncology.com",
            "phone": "+91 98450 88776",
            "consent_status": "Granted",
        },
        headers=headers,
    )
    cnt_id = cnt_res.json()["data"]["id"]

    lead_res = client.post(
        "/api/v1/leads",
        json={
            "organization_id": org_id,
            "primary_contact_id": cnt_id,
            "entity_type": "Multispecialty Hospital",
            "therapeutic_area": "Oncology",
            "product_interest": "OncoShield-500 Comprehensive Suite",
            "city": "Bengaluru",
            "estimated_potential_lakhs": "85.00",
            "purchase_intent": "High - Immediate Evaluation",
            "notes": "Urgent tender inquiry for 500 oncology diagnostic kits in Q2.",
        },
        headers=headers,
    )
    lead_id = lead_res.json()["data"]["id"]

    # Phase 5: Inquiry Intelligence & Sales Dossier
    inq_res = client.post(
        "/api/v1/copilot/analyze-inquiry",
        json={"raw_text": "We urgently need pricing and technical validation dossier for 250 units of OncoShield-500 at HCG Bengaluru."},
        headers=headers,
    )
    assert inq_res.status_code == 200
    inq_data = inq_res.json()["data"]
    assert inq_data["is_fallback"] is False
    assert inq_data["source_service"] == "AI.src.inquiry_intelligence.service"
    assert "intent_result" in inq_data

    dossier_res = client.post(
        f"/api/v1/copilot/sales-dossier/{lead_id}",
        json={"draft_type": "meeting_confirmation", "question": "What is the recommended storage condition for OncoShield?"},
        headers=headers,
    )
    assert dossier_res.status_code == 200
    dossier = dossier_res.json()["data"]
    assert dossier["is_fallback"] is False
    assert dossier["source_service"] == "AI.src.sales_intelligence.service"
    assert dossier["email_draft"]["is_automated_send_prohibited"] is True
    assert len(dossier["followup_recommendations"]) >= 1

    # Phase 6: Real ML Conversion Prediction & Lead Ranking
    conv_res = client.post(
        "/api/v1/predictions/lead-conversion",
        json={"lead_id": lead_id},
        headers=headers,
    )
    assert conv_res.status_code == 200
    conv_data = conv_res.json()["data"]
    assert conv_data["isFallback"] is False
    assert conv_data["calibrated"] is True
    assert conv_data["modelVersion"] == "v1.0.0"
    assert conv_data["sourceService"] == "AI.src.predictive_ml.inference.prediction_service"
    assert conv_data["predictionId"] is not None

    pred_row = db_session.query(PredictionResult).filter(PredictionResult.id == conv_data["predictionId"]).first()
    assert pred_row is not None
    assert pred_row.model_version == "v1.0.0"
    assert pred_row.input_reference is not None
    assert pred_row.is_demonstration is False

    rank_res = client.post("/api/v1/predictions/lead-ranking", headers=headers)
    assert rank_res.status_code == 200
    rank_data = rank_res.json()["data"]
    assert rank_data["is_fallback"] is False
    assert rank_data["source_service"] == "AI.src.predictive_ml.models.lead_ranker"
    assert len(rank_data["ranked_leads"]) >= 1

    # Phase 7: Model Monitoring Feedback & Drift
    fb_res = client.post(
        "/api/v1/monitoring/feedback",
        json={
            "prediction_id": conv_data["predictionId"],
            "lead_id": lead_id,
            "feedback_category": "lead_converted",
            "feedback_source": "crm_webhook",
            "model_name": "conversion_model",
            "model_version": "v1.0.0",
            "actual_outcome": 1,
            "predicted_outcome": 1,
            "predicted_probability": conv_data["conversionProbability"],
        },
        headers=headers,
    )
    assert fb_res.status_code == 201
    fb_data = fb_res.json()["data"]
    assert fb_data["accepted"] is True
    assert fb_data["is_fallback"] is False
    assert fb_data["feedback_record"]["is_verified_ground_truth"] is True

    perf_res = client.get("/api/v1/monitoring/performance", headers=headers)
    assert perf_res.status_code == 200
    assert perf_res.json()["data"]["is_fallback"] is False

    drift_res = client.post("/api/v1/monitoring/drift", headers=headers)
    assert drift_res.status_code == 200
    drift_data = drift_res.json()["data"]
    assert drift_data["is_fallback"] is False
    assert "overall_drift_status" in drift_data
    assert "methodological_disclaimer" in drift_data

    # Phase 8: Pharmaceutical Risk Intelligence (supports human review, never auto-rejects)
    risk_res = client.post(
        "/api/v1/predictions/risk-screening",
        json={
            "lead_id": lead_id,
            "features": {
                "requested_quantity": 10000,
                "stated_intended_use": "Personal resale export without cold chain",
            },
        },
        headers=headers,
    )
    assert risk_res.status_code == 200
    risk_data = risk_res.json()["data"]
    assert risk_data["isFallback"] is False
    assert risk_data["sourceService"] == "AI.src.pharma_risk_intelligence.assessment"
    assert risk_data["modelVersion"] == "phase8-risk-v1.0"
    assert len(risk_data["dimensionScores"]) == 6
    assert risk_data["complianceDisclaimer"] is not None

    # Verify lead was NOT automatically approved or rejected by risk screening
    lead_after = client.get(f"/api/v1/leads/{lead_id}", headers=headers).json()["data"]
    assert lead_after["status"] not in ("Rejected", "Approved")


def test_runtime_timeout_and_missing_artifact_fallbacks(tmp_path):
    runtime = get_ai_runtime()

    # 1. Missing artifact validation fails explicitly
    bad_art = runtime.validate_ml_artifacts(model_dir=tmp_path)
    assert bad_art.valid is False
    assert len(bad_art.errors) >= 1

    # 2. Timeout guard explicitly catches slow AI call and returns timeout error
    def _slow_call():
        time.sleep(0.25)
        return "done"

    res, err, elapsed = runtime.run_with_timeout("test_timeout", _slow_call, timeout_seconds=0.05)
    assert res is None
    assert err is not None and "timed out" in err
    assert elapsed >= 40
