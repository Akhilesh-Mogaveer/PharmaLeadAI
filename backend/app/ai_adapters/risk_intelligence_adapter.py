"""Phase 8 Adapter: Pharmaceutical Fraud, Suspicious Procurement & Misuse-Risk Intelligence.

Connects backend risk screening workflows directly to
`AI.src.pharma_risk_intelligence.assessment.risk_assessment_service.PharmaRiskAssessmentService`.
Preserves strict decoupling from Phase 2, 3, and 6 metrics and never auto-approves or
auto-rejects leads; risk signals exclusively support human investigation.
"""
from __future__ import annotations

from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session, joinedload

from app.ai_adapters.runtime import ensure_ai_sys_path, get_ai_runtime, utc_iso_now
from app.models.crm import Lead

ensure_ai_sys_path()

from AI.src.pharma_risk_intelligence.assessment.risk_assessment_schema import (  # noqa: E402
    ComprehensiveRiskAssessment,
    ReviewPriority,
)
from AI.src.pharma_risk_intelligence.assessment.risk_assessment_service import (  # noqa: E402
    PharmaRiskAssessmentService,
)
from AI.src.pharma_risk_intelligence.organization.organization_risk_schema import RiskLevel  # noqa: E402


def _map_crm_risk_level(level: RiskLevel) -> str:
    if level == RiskLevel.HIGH:
        return "HIGH"
    if level == RiskLevel.LOW:
        return "LOW"
    return "MODERATE"


def _map_crm_review_queue(priority: ReviewPriority) -> str:
    if priority == ReviewPriority.URGENT_INVESTIGATION:
        return "URGENT_INVESTIGATION"
    if priority == ReviewPriority.ROUTINE_ONBOARDING:
        return "ROUTINE"
    return "REVIEW"


def screen_lead_risk_with_ai(
    db: Session,
    lead: Lead,
    custom_features: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Run AI Phase 8 `PharmaRiskAssessmentService.assess_lead_risk` with full CRM & peer context."""
    runtime = get_ai_runtime()

    peer_leads = (
        db.query(Lead)
        .options(joinedload(Lead.organization), joinedload(Lead.primary_contact))
        .filter(Lead.id != lead.id, Lead.is_archived.is_(False))
        .limit(30)
        .all()
    )

    def _service_factory() -> PharmaRiskAssessmentService:
        return PharmaRiskAssessmentService()

    def _run() -> Dict[str, Any]:
        svc: PharmaRiskAssessmentService = runtime.get_or_create_service(
            "phase8_risk_intelligence", _service_factory
        )

        org = lead.organization
        cnt = lead.primary_contact
        cf = custom_features or {}

        org_name = org.name if org else f"Organization {lead.organization_id}"
        reg_id = (org.registration_number if org else None) or cf.get("registration_id")
        addr = ", ".join(p for p in [org.address if org else None, lead.city, org.state if org else None] if p)

        other_leads_dicts = [
            {
                "lead_id": pl.lead_code or pl.id,
                "organization_name": pl.organization.name if pl.organization else "",
                "organization_type": pl.entity_type,
                "registration_id": (pl.organization.registration_number or "") if pl.organization else "",
                "email": (pl.primary_contact.email or "") if pl.primary_contact else "",
                "phone": (pl.primary_contact.phone or "") if pl.primary_contact else "",
                "address": (pl.organization.address or "") if pl.organization else "",
                "city": pl.city,
            }
            for pl in peer_leads
        ]

        pot_lakhs = float(lead.estimated_potential_lakhs or 25.0)
        budget_inr = round(pot_lakhs * 100_000.0, 2)
        requested_qty = int(cf.get("requested_quantity", max(5, int(pot_lakhs * 2))))

        assessment: ComprehensiveRiskAssessment = svc.assess_lead_risk(
            lead_id=lead.lead_code or lead.id,
            organization_name=org_name,
            organization_type=lead.entity_type,
            requested_product=lead.product_interest or lead.therapeutic_area or "Specialty Pharma Assay",
            requested_quantity=requested_qty,
            estimated_budget_inr=budget_inr,
            purchase_intent=lead.purchase_intent or "product_inquiry",
            email=cnt.email if cnt else cf.get("email"),
            phone=cnt.phone if cnt else cf.get("phone"),
            registration_id=reg_id,
            address=addr or lead.city,
            inquiry_text=cf.get("inquiry_text") or lead.notes,
            stated_intended_use=cf.get("stated_intended_use"),
            historical_avg_monthly_quantity=cf.get("historical_avg_monthly_quantity"),
            recent_order_timestamps=cf.get("recent_order_timestamps"),
            supporting_documents=cf.get("supporting_documents"),
            other_leads_in_db=other_leads_dicts,
            is_tender_or_annual_rfp=bool(cf.get("is_tender_or_annual_rfp", "tender" in (lead.lead_source or "").lower())),
            is_facility_expansion=bool(cf.get("is_facility_expansion", False)),
            rule_based_qualification_score=float(lead.qualification_score) if lead.qualification_score is not None else None,
            verification_trust_score=float(lead.verification_trust_score) if lead.verification_trust_score is not None else None,
            conversion_probability=float(lead.conversion_probability) if lead.conversion_probability is not None else None,
        )

        # Aggregate weighted normalized anomaly score [0.0, 1.0] across the 6 AI risk dimensions
        dim_scores = [float(d.risk_score) for d in assessment.dimension_scores.values()]
        avg_risk = (sum(dim_scores) / len(dim_scores)) if dim_scores else 10.0
        max_risk = max(dim_scores) if dim_scores else 10.0
        anomaly_score = round(min(1.0, max(0.0, ((0.55 * max_risk + 0.45 * avg_risk) / 100.0))), 4)

        crm_risk_level = _map_crm_risk_level(assessment.overall_risk_level)
        crm_queue = _map_crm_review_queue(assessment.review_priority)

        flagged_signals = list(assessment.primary_risk_drivers)
        if assessment.contradictory_evidence:
            flagged_signals.extend(assessment.contradictory_evidence)
        if not flagged_signals and assessment.missing_critical_evidence:
            flagged_signals.extend([f"Missing evidence: {m}" for m in assessment.missing_critical_evidence[:3]])

        return {
            "assessment_id": assessment.assessment_id,
            "lead_id": lead.id,
            "lead_code": lead.lead_code,
            "compliance_risk_level": crm_risk_level,
            "ai_overall_risk_level": assessment.overall_risk_level.value,
            "review_priority_queue": crm_queue,
            "ai_review_priority": assessment.review_priority.value,
            "anomaly_score": anomaly_score,
            "flagged_signals": flagged_signals or ["Standard procurement profile; no anomalies detected"],
            "is_quarantined": assessment.review_priority == ReviewPriority.URGENT_INVESTIGATION,
            "human_investigation_required": assessment.human_investigation_required,
            "dimension_scores": {k: v.model_dump() for k, v in assessment.dimension_scores.items()},
            "mitigating_factors": assessment.mitigating_factors,
            "missing_critical_evidence": assessment.missing_critical_evidence,
            "contradictory_evidence": assessment.contradictory_evidence,
            "recommended_actions": assessment.recommended_actions,
            "compliance_disclaimer": assessment.compliance_disclaimer,
            "model_version": "phase8-risk-v1.0",
            "source_service": "AI.src.pharma_risk_intelligence.assessment",
            "input_reference": f"lead:{lead.id}:qty={requested_qty}:budget_lakhs={pot_lakhs}",
            "is_fallback": False,
            "generated_at": utc_iso_now(),
        }

    result, err, elapsed_ms = runtime.run_with_timeout("phase8_risk_screening", _run, timeout_seconds=12.0)
    if result is not None:
        result["elapsed_ms"] = elapsed_ms
        return result

    return {
        "lead_id": lead.id,
        "is_fallback": True,
        "fallback_reason": err,
        "source_service": "backend_fallback_risk",
        "elapsed_ms": elapsed_ms,
        "generated_at": utc_iso_now(),
    }
