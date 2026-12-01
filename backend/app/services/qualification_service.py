from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session

from app.models.crm import Lead
from app.models.iam import User
from app.models.workflow import QualificationScore
from app.services.audit_service import record_audit_event


DEFAULT_QUALIFICATION_WEIGHTS: Dict[str, float] = {
    "organization_fit": 25.0,
    "therapeutic_fit": 15.0,
    "product_interest": 10.0,
    "purchase_intent": 20.0,
    "business_potential": 12.0,
    "engagement": 8.0,
    "geographic_relevance": 5.0,
    "historical_and_consent": 5.0,
}


def record_or_compute_qualification(
    db: Session,
    lead: Lead,
    total_score: Optional[int] = None,
    components: Optional[Dict[str, Any]] = None,
    scoring_version: str = "rule-v2.0",
    explanation: Optional[str] = None,
    data_completeness: Optional[int] = None,
    source_service: str = "rule_based_fallback",
    weights: Optional[Dict[str, float]] = None,
) -> QualificationScore:
    """
    Stores qualification results OR computes a normalized, non-double-counted configurable
    rule-based qualification score (never conflated with ML conversion probability).
    Separates qualification score (0-100) from evidence/data confidence (0-100%).
    """
    snapshot = {
        "entity_type": lead.entity_type,
        "therapeutic_area": lead.therapeutic_area,
        "product_interest": lead.product_interest,
        "lead_source": lead.lead_source,
        "purchase_intent": lead.purchase_intent,
        "estimated_potential_lakhs": float(lead.estimated_potential_lakhs or 0),
        "consent_status": lead.consent_status,
        "city": lead.city,
        "has_primary_contact": bool(lead.primary_contact_id),
        "has_territory": bool(lead.territory_id),
    }

    is_rule_based = source_service in ("rule_based_fallback", "configurable_rule_engine", "AI.src.lead_qualification.service") or total_score is None
    priority = None

    if total_score is None:
        from app.ai_adapters.qualification_adapter import qualify_lead_with_ai

        ai_res = qualify_lead_with_ai(lead=lead, weights=weights)
        if not ai_res.get("is_fallback") and ai_res.get("total_score") is not None:
            total_score = ai_res["total_score"]
            priority = ai_res["priority"]
            components = ai_res["components"]
            scoring_version = ai_res["scoring_version"]
            explanation = ai_res["explanation"]
            data_completeness = ai_res["data_completeness"]
            source_service = ai_res["source_service"]
            is_rule_based = True

    if total_score is None:
        cfg = {**DEFAULT_QUALIFICATION_WEIGHTS, **(weights or {})}
        weight_sum = sum(max(0.0, float(v)) for v in cfg.values()) or 100.0
        norm = {k: (max(0.0, float(v)) / weight_sum) * 100.0 for k, v in cfg.items()}

        # 1. Organization Type Fit (0-1)
        org_ratio = (
            0.94 if lead.entity_type in ("Multispecialty Hospital", "Research Institution")
            else (0.86 if lead.entity_type in ("Distributor", "Diagnostic Laboratory", "Specialty Clinic") else 0.62)
        )
        # 2. Therapeutic-Area Fit (0-1)
        th_ratio = 0.92 if lead.therapeutic_area in ("Oncology", "Diagnostics", "Vaccines", "Cardiology") else 0.78
        # 3. Product Interest Specificity (0-1)
        prod_ratio = 0.92 if (lead.product_interest and len(lead.product_interest.strip()) > 8) else 0.45
        # 4. Purchase Intent (0-1)
        intent_l = (lead.purchase_intent or "").lower()
        intent_ratio = 0.95 if ("high" in intent_l or "immediate" in intent_l) else (0.72 if "medium" in intent_l else 0.40)
        # 5. Business Potential (0-1)
        pot_val = float(lead.estimated_potential_lakhs or 0)
        pot_ratio = 0.95 if pot_val >= 70 else (0.82 if pot_val >= 40 else (0.65 if pot_val >= 20 else 0.42))
        # 6. Engagement Level (0-1)
        src_l = (lead.lead_source or "").lower()
        eng_ratio = 0.92 if ("demo" in src_l or "congress" in src_l or "tender" in src_l) else (0.62 if "csv" in src_l else 0.76)
        # 7. Geographic Relevance (0-1)
        geo_ratio = 0.92 if lead.territory_id or (lead.city or "").lower() in ("bengaluru", "mumbai", "mangaluru", "hyderabad") else 0.70
        # 8. Historical & Consent Governance (0-1)
        existing_rel = bool(lead.organization and lead.organization.existing_relationship)
        hist_ratio = 0.95 if (lead.consent_status == "Granted" and existing_rel) else (0.85 if lead.consent_status == "Granted" else 0.50)

        ratios = {
            "organization_fit": org_ratio,
            "therapeutic_fit": th_ratio,
            "product_interest": prod_ratio,
            "purchase_intent": intent_ratio,
            "business_potential": pot_ratio,
            "engagement": eng_ratio,
            "geographic_relevance": geo_ratio,
            "historical_and_consent": hist_ratio,
        }

        earned_map = {k: round(norm[k] * ratios[k], 1) for k in norm}
        total_score = min(100, max(0, round(sum(earned_map.values()))))

        positives: List[str] = []
        negatives: List[str] = []
        missing: List[str] = []

        if org_ratio >= 0.85:
            positives.append(f"Institutional segment fit ({lead.entity_type})")
        if intent_ratio >= 0.90:
            positives.append("Immediate commercial evaluation intent")
        if pot_val >= 40:
            positives.append(f"Substantial illustrative contract potential (₹{pot_val:.1f} L)")
        if lead.consent_status == "Granted":
            positives.append("Verified scientific communication consent")

        if intent_ratio < 0.50:
            negatives.append("Exploratory timeline — requires nurturing prior to field allocation")
        if lead.consent_status != "Granted":
            negatives.append(f"Consent is '{lead.consent_status}' — promotional outreach gated")
        if not lead.product_interest:
            missing.append("Specific assay / product SKU interest")
        if not lead.primary_contact_id:
            missing.append("Verified primary stakeholder contact")
        if not lead.territory_id:
            missing.append("Mapped commercial territory code")
        if not lead.notes:
            missing.append("Procurement committee cycle / call notes")

        data_completeness = max(55, 96 - len(missing) * 9)
        components = {
            "engine_label": "Configurable Weighted Rule-Based Qualification Engine (v2.0)",
            "is_conversion_probability": False,
            "confidence_pct": data_completeness,
            "factors": {
                k: {"earned": earned_map[k], "max": round(norm[k], 1), "ratio": round(ratios[k], 2)}
                for k in norm
            },
            "positive_signals": positives,
            "negative_signals": negatives,
            "missing_information": missing,
        }
        explanation = (
            f"Rule-based qualification score {total_score}/100 (Data Confidence {data_completeness}%): "
            f"{lead.entity_type} in {lead.city} ({lead.therapeutic_area}) via {lead.lead_source}. "
            f"Note: Qualification score reflects commercial fit & readiness, not ML conversion probability."
        )
        source_service = "configurable_rule_engine"
        is_rule_based = True

    if priority is None:
        priority = "Hot" if total_score >= 80 else ("Warm" if total_score >= 60 else "Cold")

    score_row = QualificationScore(
        lead_id=lead.id,
        total_score=total_score,
        components=components or {},
        scoring_version=scoring_version,
        explanation=explanation or f"Recorded score {total_score}/100 from {source_service}.",
        input_snapshot=snapshot,
        data_completeness=data_completeness if data_completeness is not None else 85,
        source_service=source_service,
        is_rule_based=is_rule_based,
    )
    db.add(score_row)

    lead.qualification_score = total_score
    lead.priority = priority
    if lead.status == "New" and total_score >= 60:
        lead.status = "Qualified"

    db.flush()
    return score_row


def override_qualification_classification(
    db: Session,
    lead: Lead,
    new_score: int,
    new_priority: str,
    new_status: Optional[str],
    reason: str,
    actor: User,
    correlation_id: Optional[str] = None,
) -> QualificationScore:
    """Authorized human override of lead qualification score/tier with immutable audit trail."""
    prev_score = lead.qualification_score
    prev_priority = lead.priority

    score_row = QualificationScore(
        lead_id=lead.id,
        total_score=new_score,
        components={
            "engine_label": "Authorized Human Classification Override",
            "previous_score": prev_score,
            "previous_priority": prev_priority,
            "override_reason": reason,
            "overridden_by": actor.full_name,
            "overridden_at": datetime.now(timezone.utc).isoformat(),
        },
        scoring_version="human-override-v1",
        explanation=f"Human classification override ({prev_score} -> {new_score}, {new_priority}): {reason}",
        input_snapshot={"previous_score": prev_score, "previous_priority": prev_priority},
        data_completeness=95,
        source_service="human_override",
        is_rule_based=True,
    )
    db.add(score_row)
    lead.qualification_score = new_score
    lead.priority = new_priority
    if new_status:
        lead.status = new_status
    db.flush()

    record_audit_event(
        db,
        action="QUALIFICATION_OVERRIDDEN",
        entity_type="Lead",
        entity_id=lead.id,
        actor=actor,
        metadata={
            "previous_score": prev_score,
            "new_score": new_score,
            "previous_priority": prev_priority,
            "new_priority": new_priority,
            "reason": reason,
        },
        correlation_id=correlation_id,
    )
    return score_row
