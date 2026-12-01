"""Phase 3 Adapter: Organization & Contact Verification Intelligence.

Connects backend verification workflows directly to
`AI.src.lead_verification.verification_service.LeadVerificationService`
so commercial opportunity (Phase 2) and information trustworthiness (Phase 3)
remain strictly independent.
"""
from __future__ import annotations

from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session, joinedload

from app.ai_adapters.runtime import ensure_ai_sys_path, get_ai_runtime, utc_iso_now
from app.ai_adapters.schema_adapters import (
    build_verification_evidence_chain,
    lead_orm_to_ai_lead_record,
)
from app.models.crm import Lead

ensure_ai_sys_path()

from AI.src.lead_verification.schemas import LeadVerificationResult, TrustCategory  # noqa: E402
from AI.src.lead_verification.verification_service import LeadVerificationService  # noqa: E402


def _map_trust_tier(trust_cat: TrustCategory, trust_score: int) -> str:
    if trust_cat == TrustCategory.HIGH_TRUST or trust_score >= 75:
        return "VERIFIED"
    if trust_cat == TrustCategory.LOW_TRUST or trust_score < 50:
        return "SUSPICIOUS"
    return "UNVERIFIED"


def verify_lead_with_ai(
    db: Session,
    lead: Lead,
) -> Dict[str, Any]:
    """Run AI Phase 3 `LeadVerificationService.verify_lead` with CRM evidence & peer context."""
    runtime = get_ai_runtime()

    # Load peer leads sharing same contact email/phone for conflict correlation
    competing_orm: List[Lead] = []
    if lead.primary_contact and lead.primary_contact.email:
        competing_orm = (
            db.query(Lead)
            .options(joinedload(Lead.organization), joinedload(Lead.primary_contact))
            .filter(Lead.id != lead.id, Lead.is_archived.is_(False))
            .limit(25)
            .all()
        )

    def _service_factory() -> LeadVerificationService:
        return LeadVerificationService()

    def _run() -> Dict[str, Any]:
        svc: LeadVerificationService = runtime.get_or_create_service(
            "phase3_verification", _service_factory
        )
        lead_record = lead_orm_to_ai_lead_record(lead)
        evidence_chain = build_verification_evidence_chain(lead)
        competing_records = [lead_orm_to_ai_lead_record(c) for c in competing_orm]

        res: LeadVerificationResult = svc.verify_lead(
            lead=lead_record,
            external_evidence=evidence_chain,
            competing_leads_for_contact=competing_records or None,
        )

        trust_score = min(100, max(0, round(res.overall_trust_score)))
        tier = _map_trust_tier(res.trust_category, trust_score)

        factors: List[str] = []
        factors.extend(res.organization_verification.notes)
        factors.extend(res.contact_verification.notes)
        for dim in res.dimension_scores.values():
            if dim.explanation:
                factors.append(f"{dim.dimension_name}: {dim.explanation}")

        return {
            "lead_id": lead.id,
            "verification_trust_score": trust_score,
            "verification_tier": tier,
            "trust_category": res.trust_category.value,
            "overall_verification_status": res.overall_verification_status.value,
            "verification_factors": list(dict.fromkeys(factors)),
            "organization_verification": res.organization_verification.model_dump(),
            "contact_verification": res.contact_verification.model_dump(),
            "dimension_scores": {k: v.model_dump() for k, v in res.dimension_scores.items()},
            "conflicts": [c.model_dump() for c in res.conflicts],
            "evidence_chain": [e.model_dump() for e in res.evidence_chain],
            "requires_human_review": res.requires_human_review,
            "recommended_actions": res.recommended_actions,
            "model_version": "phase3-verification-v1.0",
            "source_service": "AI.src.lead_verification.verification_service",
            "input_reference": lead.id,
            "is_fallback": False,
            "evaluated_at": utc_iso_now(),
        }

    result, err, elapsed_ms = runtime.run_with_timeout("phase3_verify_lead", _run, timeout_seconds=8.0)
    if result is not None:
        result["elapsed_ms"] = elapsed_ms
        return result

    return {
        "lead_id": lead.id,
        "verification_trust_score": None,
        "is_fallback": True,
        "fallback_reason": err,
        "source_service": "backend_fallback_verification",
        "elapsed_ms": elapsed_ms,
    }
