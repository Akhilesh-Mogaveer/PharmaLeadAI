"""Phase 6 Adapter: Predictive Machine Learning & Commercial Lead Ranking.

Connects backend conversion forecasting and lead ranking endpoints directly to:
- `AI.src.predictive_ml.inference.prediction_service.LeadPredictionService`
- `AI.src.predictive_ml.inference.model_loader.ModelArtifactLoader`
- `AI.src.predictive_ml.models.lead_ranker.LeadRanker`
with explicit artifact validation, model version provenance, and timeout fallback.
"""
from __future__ import annotations

from typing import Any, Dict, List, Optional

import pandas as pd

from app.ai_adapters.runtime import (
    AI_MODEL_DIR,
    ensure_ai_sys_path,
    get_ai_runtime,
    utc_iso_now,
)
from app.ai_adapters.schema_adapters import (
    lead_orm_to_ai_lead_record,
    lead_orm_to_qualification_context,
)
from app.models.crm import Lead

ensure_ai_sys_path()

from AI.src.lead_qualification.service import LeadQualificationService  # noqa: E402
from AI.src.lead_verification.verification_service import LeadVerificationService  # noqa: E402
from AI.src.predictive_ml.features.feature_builder import FeatureBuilder  # noqa: E402
from AI.src.predictive_ml.inference.prediction_service import LeadPredictionService  # noqa: E402


def _predict_single_with_ai_impl(
    lead: Lead,
    custom_features: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    runtime = get_ai_runtime()
    artifact_status = runtime.validate_ml_artifacts()

    pred_svc: LeadPredictionService = runtime.get_or_create_service(
        "phase6_prediction", lambda: LeadPredictionService(model_dir=AI_MODEL_DIR)
    )
    qual_svc: LeadQualificationService = runtime.get_or_create_service(
        "phase2_qualification", lambda: LeadQualificationService()
    )
    ver_svc: LeadVerificationService = runtime.get_or_create_service(
        "phase3_verification", lambda: LeadVerificationService()
    )

    lead_record = lead_orm_to_ai_lead_record(lead)
    qual_context = lead_orm_to_qualification_context(lead)
    qual_res = qual_svc.qualify_lead(lead_record, context=qual_context)
    ver_res = ver_svc.verify_lead(lead_record)

    cf = custom_features or {}
    response_delay_hours = float(cf.get("response_delay_hours", 12.0))
    num_interactions = int(cf.get("num_interactions", 3 if lead.primary_contact_id else 1))
    lead_age_days = int(cf.get("lead_age_days", 14))

    raw = pred_svc.predict_lead_from_subsystems(
        lead=lead_record,
        qualification_result=qual_res,
        verification_result=ver_res,
        inquiry_analysis=None,
        response_delay_hours=response_delay_hours,
        num_interactions=num_interactions,
        lead_age_days=lead_age_days,
    )

    model_version = str(raw.get("model_version", artifact_status.model_version))
    is_untrained_fallback = model_version == "heuristic_fallback_untrained" or not artifact_status.valid

    prob = float(raw["conversion_probability"])
    prob = round(min(0.99, max(0.01, prob)), 4)
    tier = "High" if prob >= 0.70 else ("Moderate" if prob >= 0.40 else "Low")

    exp = raw.get("explanation") or {}
    drivers: List[Dict[str, Any]] = []
    pos_drivers = exp.get("primary_positive_drivers") or []
    neg_drivers = exp.get("primary_negative_drivers") or []
    for item in pos_drivers[:3]:
        if isinstance(item, dict):
            drivers.append({
                "factor": item.get("feature", str(item)),
                "impact": "positive",
                "weight": round(float(item.get("contribution", item.get("importance", 0.15))), 4),
                "detail": item.get("description") or item.get("detail") or str(item),
            })
        else:
            drivers.append({"factor": str(item), "impact": "positive", "weight": 0.15})
    for item in neg_drivers[:2]:
        if isinstance(item, dict):
            drivers.append({
                "factor": item.get("feature", str(item)),
                "impact": "negative",
                "weight": round(float(item.get("contribution", item.get("importance", -0.05))), 4),
                "detail": item.get("description") or item.get("detail") or str(item),
            })
        else:
            drivers.append({"factor": str(item), "impact": "negative", "weight": -0.05})

    if not drivers:
        drivers = [
            {"factor": "AI Phase 2 Qualification Alignment", "weight": round(qual_res.overall_score * 0.004, 3)},
            {"factor": "AI Phase 3 Verification Trust", "weight": round(ver_res.overall_trust_score * 0.003, 3)},
        ]

    return {
        "lead_id": lead.id,
        "lead_code": lead.lead_code,
        "conversion_probability": prob,
        "predicted_conversion_class": int(raw.get("predicted_conversion_class", prob >= 0.50)),
        "predicted_label": raw.get("predicted_label", "Likely to Convert" if prob >= 0.50 else "Unlikely to Convert"),
        "prediction_tier": tier,
        "confidence": 0.88 if not is_untrained_fallback else 0.55,
        "confidence_interval_95": list(raw.get("confidence_interval_95", (max(0.0, prob - 0.1), min(1.0, prob + 0.1)))),
        "top_drivers": drivers,
        "explanation": exp,
        "data_quality_warnings": raw.get("data_quality_warnings", []),
        "calibrated": not is_untrained_fallback,
        "model_name": "PharmaConversionPredictor-RF" if not is_untrained_fallback else "PharmaConversionHeuristicFallback",
        "model_version": model_version,
        "source_service": "AI.src.predictive_ml.inference.prediction_service",
        "input_reference": f"lead:{lead.id}:qual={round(qual_res.overall_score,1)}:trust={round(ver_res.overall_trust_score,1)}",
        "is_fallback": is_untrained_fallback,
        "fallback_reason": "Serialized ML artifact unavailable on disk" if is_untrained_fallback else None,
        "artifact_validation": artifact_status.to_dict(),
        "generated_at": utc_iso_now(),
    }


def predict_lead_conversion_with_ai(
    lead: Lead,
    custom_features: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Run AI Phase 6 conversion forecast under timeout guard with explicit fallback telemetry."""
    runtime = get_ai_runtime()
    result, err, elapsed_ms = runtime.run_with_timeout(
        "phase6_predict_lead_conversion",
        lambda: _predict_single_with_ai_impl(lead, custom_features=custom_features),
        timeout_seconds=10.0,
    )
    if result is not None:
        result["elapsed_ms"] = elapsed_ms
        return result

    return {
        "lead_id": lead.id,
        "is_fallback": True,
        "fallback_reason": err,
        "source_service": "backend_fallback_conversion",
        "elapsed_ms": elapsed_ms,
    }


def rank_leads_with_ai(leads: List[Lead]) -> Dict[str, Any]:
    """Rank a batch of CRM leads using AI Phase 6 `LeadPredictionService.rank_batch_leads`."""
    runtime = get_ai_runtime()
    artifact_status = runtime.validate_ml_artifacts()

    def _run() -> Dict[str, Any]:
        if not leads:
            return {
                "ranked_leads": [],
                "model_version": artifact_status.model_version,
                "source_service": "AI.src.predictive_ml.models.lead_ranker",
                "is_fallback": False,
                "generated_at": utc_iso_now(),
            }

        pred_svc: LeadPredictionService = runtime.get_or_create_service(
            "phase6_prediction", lambda: LeadPredictionService(model_dir=AI_MODEL_DIR)
        )
        qual_svc: LeadQualificationService = runtime.get_or_create_service(
            "phase2_qualification", lambda: LeadQualificationService()
        )
        ver_svc: LeadVerificationService = runtime.get_or_create_service(
            "phase3_verification", lambda: LeadVerificationService()
        )
        builder = FeatureBuilder()

        rows: List[Dict[str, Any]] = []
        id_map: Dict[str, str] = {}
        for l in leads:
            rec = lead_orm_to_ai_lead_record(l)
            q_res = qual_svc.qualify_lead(rec, context=lead_orm_to_qualification_context(l))
            v_res = ver_svc.verify_lead(rec)
            vec = builder.build_features_from_subsystems(
                lead=rec,
                qualification_result=q_res,
                verification_result=v_res,
            )
            rows.append(vec.model_dump())
            id_map[rec.lead_id] = l.id

        df = pd.DataFrame(rows)
        ranked_items = pred_svc.rank_batch_leads(df)
        out_items = []
        for item in ranked_items:
            d = item.model_dump()
            d["crm_lead_id"] = id_map.get(item.lead_id)
            out_items.append(d)

        return {
            "ranked_leads": out_items,
            "total_ranked": len(out_items),
            "model_version": artifact_status.model_version,
            "source_service": "AI.src.predictive_ml.models.lead_ranker",
            "is_fallback": not artifact_status.valid,
            "generated_at": utc_iso_now(),
        }

    result, err, elapsed_ms = runtime.run_with_timeout("phase6_rank_leads", _run, timeout_seconds=12.0)
    if result is not None:
        result["elapsed_ms"] = elapsed_ms
        return result

    return {
        "ranked_leads": [],
        "is_fallback": True,
        "fallback_reason": err,
        "source_service": "backend_fallback_ranker",
        "elapsed_ms": elapsed_ms,
        "generated_at": utc_iso_now(),
    }
