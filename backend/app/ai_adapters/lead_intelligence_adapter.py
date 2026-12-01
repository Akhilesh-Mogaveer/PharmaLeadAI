"""Phase 1 Adapter: Lead Normalization, Duplicate Detection & Evidence Completeness.

Connects backend services directly to `AI.src.lead_intelligence`:
- `normalizer` (organization, contact, email, phone)
- `duplicate_detector` (`compare_leads`, `find_duplicates`, `string_similarity`)
- `evidence_gap` (`analyze_evidence_gaps`)
"""
from __future__ import annotations

from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session, joinedload

from app.ai_adapters.runtime import ensure_ai_sys_path, get_ai_runtime, utc_iso_now
from app.ai_adapters.schema_adapters import lead_orm_to_ai_lead_record
from app.models.crm import Contact, Lead, Organization

ensure_ai_sys_path()

from AI.src.lead_intelligence.duplicate_detector import (  # noqa: E402
    compare_leads,
    string_similarity,
)
from AI.src.lead_intelligence.evidence_gap import analyze_evidence_gaps  # noqa: E402
from AI.src.lead_intelligence.normalizer import (  # noqa: E402
    normalize_contact_name,
    normalize_organization_name,
    validate_email,
    validate_phone,
)
from AI.src.lead_intelligence.schemas import (  # noqa: E402
    DuplicateMatchType,
    LeadRecord,
    ProvenanceType,
)


def normalize_lead_inputs_with_ai(
    organization_name: str,
    contact_name: Optional[str] = None,
    contact_title: Optional[str] = None,
    email: Optional[str] = None,
    phone: Optional[str] = None,
    city: Optional[str] = None,
    state: Optional[str] = None,
    provenance: str = "manual_entry",
) -> Dict[str, Any]:
    """Normalize organization, contact, email, and phone via AI Phase 1 normalizer."""
    runtime = get_ai_runtime()

    def _run() -> Dict[str, Any]:
        prov_enum = (
            ProvenanceType(provenance)
            if provenance in {p.value for p in ProvenanceType}
            else ProvenanceType.MANUAL_ENTRY
        )
        org = normalize_organization_name(
            raw_name=organization_name,
            city=city,
            state=state,
            provenance=prov_enum,
        )
        cnt = normalize_contact_name(
            raw_name=contact_name or "",
            raw_designation=contact_title,
            provenance=prov_enum,
        )
        em = validate_email(raw_email=email or "", provenance=prov_enum)
        ph = validate_phone(raw_phone=phone or "", provenance=prov_enum)
        return {
            "organization": org.model_dump(),
            "contact": cnt.model_dump(),
            "email": em.model_dump(),
            "phone": ph.model_dump(),
            "source_service": "AI.src.lead_intelligence.normalizer",
            "model_version": "phase1-normalizer-v1.0",
            "is_fallback": False,
            "evaluated_at": utc_iso_now(),
        }

    res, err, _ = runtime.run_with_timeout("phase1_normalize", _run, timeout_seconds=5.0)
    if res is not None:
        return res

    return {
        "organization": {"raw_name": organization_name, "normalized_name": organization_name, "canonical_name": organization_name},
        "contact": {"raw_name": contact_name or "", "full_name": contact_name or ""},
        "email": {"raw_email": email or "", "is_valid": bool(email and "@" in email)},
        "phone": {"raw_phone": phone or "", "is_valid": bool(phone)},
        "source_service": "backend_fallback_normalizer",
        "model_version": "fallback-v1",
        "is_fallback": True,
        "fallback_reason": err,
        "evaluated_at": utc_iso_now(),
    }


def detect_duplicates_with_ai(
    db: Session,
    organization_name: str,
    registration_number: Optional[str] = None,
    contact_name: Optional[str] = None,
    contact_email: Optional[str] = None,
    contact_phone: Optional[str] = None,
    city: Optional[str] = None,
    address: Optional[str] = None,
    exclude_lead_id: Optional[str] = None,
    threshold_pct: int = 72,
) -> List[Dict[str, Any]]:
    """Compare candidate lead attributes against active CRM leads using AI Phase 1 duplicate detector."""
    runtime = get_ai_runtime()
    active_leads = (
        db.query(Lead)
        .options(joinedload(Lead.organization), joinedload(Lead.primary_contact))
        .filter(Lead.is_archived.is_(False))
        .all()
    )

    def _run() -> List[Dict[str, Any]]:
        norm_org = normalize_organization_name(raw_name=organization_name, city=city)
        norm_contact = normalize_contact_name(raw_name=contact_name or "Unknown Contact")
        val_email = validate_email(raw_email=contact_email or "")
        val_phone = validate_phone(raw_phone=contact_phone or "")

        candidate_record = LeadRecord(
            lead_id=exclude_lead_id or "CANDIDATE-CHECK",
            organization=norm_org,
            contact=norm_contact,
            email=val_email,
            phone=val_phone,
            territory=city,
        )

        cand_reg = (registration_number or "").strip().upper()
        cand_city = (city or "").strip().lower()
        cand_email = (val_email.normalized_email or (contact_email or "").strip().lower())
        matches: List[Dict[str, Any]] = []

        for db_lead in active_leads:
            if exclude_lead_id and (db_lead.id == exclude_lead_id or db_lead.lead_code == exclude_lead_id):
                continue

            existing_record = lead_orm_to_ai_lead_record(db_lead)
            ai_match = compare_leads(candidate_record, existing_record, fuzzy_threshold=threshold_pct / 100.0)

            org = db_lead.organization
            cnt = db_lead.primary_contact
            ex_org_name = org.name if org else ""
            ex_reg = (org.registration_number or "").strip().upper() if org else ""
            ex_email = (cnt.email or "").strip().lower() if cnt else ""
            ex_contact_name = cnt.full_name if cnt else ""
            ex_city = (db_lead.city or "").strip().lower()

            reg_exact = bool(cand_reg and ex_reg and cand_reg == ex_reg)
            ai_pct = round(ai_match.overall_confidence * 100)

            # Supplement AI similarity when registration numbers match identically
            similarity_pct = max(ai_pct, 97 if reg_exact else 0)
            # Also evaluate org-only partial match for campus/wing detection when contact differs
            if similarity_pct < threshold_pct and org:
                org_sim = string_similarity(norm_org.canonical_name, existing_record.organization.canonical_name)
                if org_sim >= 0.78 and cand_city and ex_city and cand_city == ex_city:
                    similarity_pct = max(similarity_pct, round(org_sim * 88))

            if similarity_pct < threshold_pct:
                continue

            matching_attrs: List[str] = []
            if reg_exact:
                matching_attrs.append(f"Registration ID ({cand_reg})")
            for key, val in ai_match.field_similarities.items():
                if val >= 0.78:
                    matching_attrs.append(f"{key.title()} Similarity ({round(val * 100)}%)")
            if not matching_attrs and ai_match.explanation:
                matching_attrs.append(ai_match.explanation)

            conflicting_attrs: List[Dict[str, str]] = []
            if organization_name and ex_org_name and organization_name.strip().lower() != ex_org_name.strip().lower():
                conflicting_attrs.append(
                    {"field": "Organization Name", "existing_value": ex_org_name, "candidate_value": organization_name}
                )
            if contact_name and ex_contact_name and string_similarity(contact_name, ex_contact_name) < 0.85:
                conflicting_attrs.append(
                    {"field": "Primary Contact", "existing_value": ex_contact_name, "candidate_value": contact_name}
                )
            if cand_email and ex_email and cand_email != ex_email:
                conflicting_attrs.append(
                    {"field": "Email Address", "existing_value": ex_email, "candidate_value": cand_email}
                )
            if cand_city and ex_city and cand_city != ex_city:
                conflicting_attrs.append(
                    {"field": "City / Location", "existing_value": db_lead.city, "candidate_value": city or ""}
                )

            is_branch = ai_match.match_type == DuplicateMatchType.BRANCH_RELATIONSHIP or (
                not reg_exact
                and any(w in organization_name.lower() for w in ("wing", "branch", "annex", "unit", "phase"))
                and cand_email != ex_email
            )
            classification = "Affiliated Campus / Wing" if is_branch and ai_match.match_type != DuplicateMatchType.EXACT_MATCH else "Probable Entity Duplicate"
            recommended_resolution = (
                "Keep Separate — Link as Affiliated Multi-Campus / Wing"
                if classification == "Affiliated Campus / Wing"
                else "Human Review — Merge into Golden Record if Same Buying Unit"
            )

            matches.append(
                {
                    "matched_lead_id": db_lead.id,
                    "matched_lead_code": db_lead.lead_code,
                    "golden_organization_name": ex_org_name,
                    "similarity_pct": similarity_pct,
                    "match_classification": classification,
                    "ai_match_type": ai_match.match_type.value,
                    "matching_attributes": matching_attrs,
                    "conflicting_attributes": conflicting_attrs,
                    "explanation": ai_match.explanation,
                    "recommended_resolution": recommended_resolution,
                    "auto_merged": False,
                    "source_service": "AI.src.lead_intelligence.duplicate_detector",
                    "model_version": "phase1-duplicate-v1.0",
                    "is_fallback": False,
                }
            )

        matches.sort(key=lambda m: m["similarity_pct"], reverse=True)
        return matches

    res, err, _ = runtime.run_with_timeout("phase1_duplicate_detection", _run, timeout_seconds=8.0)
    if res is not None:
        return res

    raise RuntimeError(f"AI duplicate detection failed: {err}")


def analyze_lead_evidence_gaps_with_ai(
    lead: Lead,
    organization: Optional[Organization] = None,
    contact: Optional[Contact] = None,
) -> Dict[str, Any]:
    """Run Phase 1 `analyze_evidence_gaps` for a CRM Lead ORM instance."""
    runtime = get_ai_runtime()

    def _run() -> Dict[str, Any]:
        record = lead_orm_to_ai_lead_record(lead, organization=organization, contact=contact)
        gap_report = analyze_evidence_gaps(record)
        return {
            **gap_report.model_dump(),
            "source_service": "AI.src.lead_intelligence.evidence_gap",
            "model_version": "phase1-evidence-gap-v1.0",
            "input_reference": lead.id,
            "is_fallback": False,
            "evaluated_at": utc_iso_now(),
        }

    res, err, _ = runtime.run_with_timeout("phase1_evidence_gap", _run, timeout_seconds=5.0)
    if res is not None:
        return res

    return {
        "lead_id": lead.lead_code or lead.id,
        "data_completeness_score": 0.5,
        "missing_critical_fields": ["evidence_gap_timeout"],
        "low_confidence_fields": [],
        "requires_human_verification": True,
        "recommended_actions": ["Review missing lead information manually."],
        "source_service": "backend_fallback_evidence_gap",
        "model_version": "fallback-v1",
        "input_reference": lead.id,
        "is_fallback": True,
        "fallback_reason": err,
        "evaluated_at": utc_iso_now(),
    }
