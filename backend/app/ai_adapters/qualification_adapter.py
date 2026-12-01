"""Phase 2 Adapter: Explainable Lead Qualification Engine.

Delegates qualification scoring and evidence-gap synthesis directly to
`AI.src.lead_qualification.service.LeadQualificationService`, without duplicating
scoring logic in the backend.
"""
from __future__ import annotations

from typing import Any, Dict, Optional

from app.ai_adapters.runtime import ensure_ai_sys_path, get_ai_runtime, utc_iso_now
from app.ai_adapters.schema_adapters import (
    lead_orm_to_ai_lead_record,
    lead_orm_to_qualification_context,
)
from app.models.crm import Lead

ensure_ai_sys_path()

from AI.src.lead_qualification.schemas import (  # noqa: E402
    LeadQualificationResult,
    PriorityCategory,
    ScoringWeightsConfig,
)
from AI.src.lead_qualification.service import LeadQualificationService  # noqa: E402


def _map_priority_category(category: PriorityCategory) -> str:
    if category == PriorityCategory.HIGH:
        return "Hot"
    if category == PriorityCategory.MEDIUM:
        return "Warm"
    return "Cold"


def _adapt_weights(weights: Optional[Dict[str, float]]) -> Optional[ScoringWeightsConfig]:
    if not weights:
        return None
    mapped = {
        "organization_relevance": float(weights.get("organization_relevance", weights.get("organization_fit", 20.0))),
        "product_relevance": float(weights.get("product_relevance", weights.get("product_interest", 20.0))),
        "purchase_intent": float(weights.get("purchase_intent", 20.0)),
        "engagement": float(weights.get("engagement", 15.0)),
        "business_potential": float(weights.get("business_potential", 15.0)),
        "geographic_fit": float(weights.get("geographic_fit", weights.get("geographic_relevance", 10.0))),
    }
    total = sum(mapped.values())
    if total <= 0:
        return None
    if abs(total - 100.0) > 0.01:
        scale = 100.0 / total
        keys = list(mapped.keys())
        for k in keys[:-1]:
            mapped[k] = round(mapped[k] * scale, 2)
        mapped[keys[-1]] = round(100.0 - sum(mapped[k] for k in keys[:-1]), 2)
    return ScoringWeightsConfig(**mapped)


def qualify_lead_with_ai(
    lead: Lead,
    weights: Optional[Dict[str, float]] = None,
) -> Dict[str, Any]:
    """Run AI Phase 2 `LeadQualificationService.qualify_lead` on a CRM Lead."""
    runtime = get_ai_runtime()

    def _service_factory() -> LeadQualificationService:
        return LeadQualificationService()

    def _run() -> Dict[str, Any]:
        svc: LeadQualificationService = runtime.get_or_create_service(
            "phase2_qualification", _service_factory
        )
        lead_record = lead_orm_to_ai_lead_record(lead)
        context = lead_orm_to_qualification_context(lead)
        weights_cfg = _adapt_weights(weights)

        res: LeadQualificationResult = svc.qualify_lead(
            lead=lead_record,
            context=context,
            weights=weights_cfg,
        )

        total_score = min(100, max(0, round(res.overall_score)))
        data_completeness = min(100, max(0, round(res.data_confidence_score * 100)))
        priority = _map_priority_category(res.priority_category)

        factors_dict = {
            name: {
                "earned": factor.weighted_contribution,
                "max": factor.weight,
                "raw_score": factor.raw_score,
                "ratio": round(factor.raw_score / 100.0, 2),
                "status": factor.status,
                "confidence": factor.confidence,
                "positive_reasons": factor.positive_reasons,
                "negative_or_missing_evidence": factor.negative_or_missing_evidence,
            }
            for name, factor in res.factors.items()
        }

        explanation = (
            f"AI Phase 2 Qualification Score {total_score}/100 ({res.priority_category.value}, "
            f"Data Confidence {data_completeness}%): {lead.entity_type} in {lead.city} "
            f"({lead.therapeutic_area}) via {lead.lead_source}. "
            f"Note: Commercial fit score is independent of ML conversion probability and trust verification."
        )

        return {
            "total_score": total_score,
            "priority": priority,
            "priority_category": res.priority_category.value,
            "data_completeness": data_completeness,
            "requires_human_verification": res.requires_human_verification,
            "scoring_version": "ai-phase2-v1.0",
            "source_service": "AI.src.lead_qualification.service",
            "is_rule_based": True,
            "is_fallback": False,
            "input_reference": lead.id,
            "evaluated_at": utc_iso_now(),
            "explanation": explanation,
            "components": {
                "engine_label": "AI Phase 2 Explainable Lead Qualification Engine",
                "is_conversion_probability": False,
                "confidence_pct": data_completeness,
                "factors": factors_dict,
                "positive_signals": res.all_positive_reasons,
                "negative_signals": res.all_negative_or_missing_evidence,
                "missing_information": res.missing_critical_fields,
                "recommended_actions": res.recommended_actions,
                "requires_human_verification": res.requires_human_verification,
            },
        }

    result, err, elapsed_ms = runtime.run_with_timeout("phase2_qualify_lead", _run, timeout_seconds=8.0)
    if result is not None:
        result["elapsed_ms"] = elapsed_ms
        return result

    return {
        "total_score": None,
        "is_fallback": True,
        "fallback_reason": err,
        "source_service": "rule_based_fallback",
        "elapsed_ms": elapsed_ms,
    }
