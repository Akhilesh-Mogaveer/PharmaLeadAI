from typing import Any, Dict, Optional
from sqlalchemy.orm import Session

from app.models.crm import Lead
from app.models.workflow import QualificationScore


def record_or_compute_qualification(
    db: Session,
    lead: Lead,
    total_score: Optional[int] = None,
    components: Optional[Dict[str, Any]] = None,
    scoring_version: str = "rule-v1.0",
    explanation: Optional[str] = None,
    data_completeness: Optional[int] = None,
    source_service: str = "rule_based_fallback",
) -> QualificationScore:
    """
    Stores qualification results from Member 3's AI/ML service OR computes a clearly
    labelled deterministic rule-based fallback score when external scores are omitted.
    Appends a new QualificationScore row to preserve complete historical scoring.
    """
    snapshot = {
        "entity_type": lead.entity_type,
        "therapeutic_area": lead.therapeutic_area,
        "lead_source": lead.lead_source,
        "purchase_intent": lead.purchase_intent,
        "estimated_potential_lakhs": float(lead.estimated_potential_lakhs),
        "consent_status": lead.consent_status,
        "city": lead.city,
    }

    is_rule_based = source_service == "rule_based_fallback" or total_score is None

    if total_score is None:
        # Deterministic rule-based fallback (explicitly marked is_rule_based=True)
        org_fit = 28 if lead.entity_type in ("Multispecialty Hospital", "Research Institution") else (
            24 if lead.entity_type in ("Distributor", "Specialty Clinic", "Diagnostic Laboratory") else 16
        )
        intent_Lower = (lead.purchase_intent or "").lower()
        intent_pts = 28 if "high" in intent_Lower or "immediate" in intent_Lower else (20 if "medium" in intent_Lower else 12)
        src_lower = (lead.lead_source or "").lower()
        eng_pts = 14 if "demo" in src_lower or "congress" in src_lower else 10
        pot_val = float(lead.estimated_potential_lakhs or 0)
        pot_pts = 14 if pot_val >= 60 else (11 if pot_val >= 30 else 7)
        hist_pts = 8 if lead.consent_status == "Granted" else 5

        total_score = min(100, org_fit + intent_pts + eng_pts + pot_pts + hist_pts)
        components = {
            "organization_fit": {"earned": org_fit, "max": 30},
            "purchase_intent": {"earned": intent_pts, "max": 30},
            "engagement": {"earned": eng_pts, "max": 15},
            "business_potential": {"earned": pot_pts, "max": 15},
            "source_and_history": {"earned": hist_pts, "max": 10},
        }
        missing_count = sum(1 for v in [lead.primary_contact_id, lead.product_interest, lead.territory_id] if not v)
        data_completeness = max(60, 96 - missing_count * 10)
        explanation = (
            f"Rule-based deterministic qualification ({total_score}/100): "
            f"{lead.entity_type} in {lead.city} ({lead.therapeutic_area}) via {lead.lead_source}."
        )
        source_service = "rule_based_fallback"
        is_rule_based = True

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
