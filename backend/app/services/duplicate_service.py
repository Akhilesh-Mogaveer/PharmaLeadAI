"""
Explainable Multi-Signal Duplicate & Affiliated Campus Detection Service.
Evaluates exact registration identifiers, normalized phone numbers, email addresses,
institutional domains, geographic cities, and fuzzy organization name similarity.
"""
from __future__ import annotations

import difflib
import re
from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session, joinedload

from app.models.crm import Lead


FREE_EMAIL_DOMAINS = {"gmail.com", "yahoo.com", "outlook.com", "hotmail.com", "rediffmail.com"}


def _norm_org(name: Optional[str]) -> str:
    if not name:
        return ""
    cleaned = re.sub(r"\b(pvt|ltd|private|limited|the|and)\b", " ", name.lower())
    cleaned = re.sub(r"[^a-z0-9\s]", " ", cleaned)
    return " ".join(cleaned.split())


def _norm_phone(phone: Optional[str]) -> str:
    if not phone:
        return ""
    digits = re.sub(r"\D", "", phone)
    return digits[-10:] if len(digits) >= 10 else digits


def _fuzzy_ratio(a: Optional[str], b: Optional[str]) -> float:
    if not a or not b:
        return 0.0
    a_c, b_c = a.strip().lower(), b.strip().lower()
    if a_c == b_c:
        return 1.0
    return round(difflib.SequenceMatcher(None, a_c, b_c).ratio(), 4)


def evaluate_duplicate_candidates(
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
    """
    Compares candidate lead attributes against active CRM leads using AI Phase 1
    duplicate_detector (`compare_leads`), with explicit fallback only if AI execution fails.
    Never auto-merges.
    """
    try:
        from app.ai_adapters.lead_intelligence_adapter import detect_duplicates_with_ai

        return detect_duplicates_with_ai(
            db=db,
            organization_name=organization_name,
            registration_number=registration_number,
            contact_name=contact_name,
            contact_email=contact_email,
            contact_phone=contact_phone,
            city=city,
            address=address,
            exclude_lead_id=exclude_lead_id,
            threshold_pct=threshold_pct,
        )
    except Exception:
        pass

    leads = (
        db.query(Lead)
        .options(joinedload(Lead.organization), joinedload(Lead.primary_contact))
        .filter(Lead.is_archived.is_(False))
        .all()
    )

    cand_org_norm = _norm_org(organization_name)
    cand_phone = _norm_phone(contact_phone)
    cand_email = (contact_email or "").strip().lower()
    cand_domain = cand_email.split("@")[1] if "@" in cand_email else ""
    cand_reg = (registration_number or "").strip().upper()
    cand_city = (city or "").strip().lower()

    matches: List[Dict[str, Any]] = []

    for lead in leads:
        if exclude_lead_id and lead.id == exclude_lead_id:
            continue

        org = lead.organization
        contact = lead.primary_contact
        ex_org_name = org.name if org else ""
        ex_reg = (org.registration_number or "").strip().upper() if org else ""
        ex_email = (contact.email or "").strip().lower() if contact else ""
        ex_domain = ex_email.split("@")[1] if "@" in ex_email else ""
        ex_phone = _norm_phone(contact.phone if contact else None)
        ex_contact_name = contact.full_name if contact else ""
        ex_city = (lead.city or "").strip().lower()
        ex_addr = (org.address or "") if org else ""

        matching_attrs: List[str] = []
        conflicting_attrs: List[Dict[str, str]] = []

        reg_exact = bool(cand_reg and ex_reg and cand_reg == ex_reg)
        email_exact = bool(cand_email and ex_email and cand_email == ex_email)
        phone_exact = bool(cand_phone and ex_phone and len(cand_phone) >= 8 and cand_phone == ex_phone)
        domain_match = bool(
            cand_domain and ex_domain and cand_domain not in FREE_EMAIL_DOMAINS and cand_domain == ex_domain
        )
        org_sim = _fuzzy_ratio(cand_org_norm, _norm_org(ex_org_name))
        contact_sim = _fuzzy_ratio(contact_name, ex_contact_name)
        city_match = bool(cand_city and ex_city and cand_city == ex_city)
        addr_sim = _fuzzy_ratio(address, ex_addr) if address and ex_addr else 0.0

        if reg_exact:
            matching_attrs.append(f"Registration ID ({cand_reg})")
        if email_exact:
            matching_attrs.append(f"Exact Email ({cand_email})")
        elif domain_match:
            matching_attrs.append(f"Institutional Domain (@{cand_domain})")
        if phone_exact:
            matching_attrs.append("Normalized Switchboard / Phone")
        if org_sim >= 0.78:
            matching_attrs.append(f"Organization Name Similarity ({round(org_sim * 100)}%)")
        if city_match:
            matching_attrs.append(f"City ({lead.city})")
        if addr_sim >= 0.75:
            matching_attrs.append("Street Address Overlap")

        if organization_name and ex_org_name and organization_name.strip().lower() != ex_org_name.strip().lower():
            conflicting_attrs.append(
                {"field": "Organization Name", "existing_value": ex_org_name, "candidate_value": organization_name}
            )
        if contact_name and ex_contact_name and contact_sim < 0.85:
            conflicting_attrs.append(
                {"field": "Primary Contact", "existing_value": ex_contact_name, "candidate_value": contact_name}
            )
        if cand_email and ex_email and not email_exact:
            conflicting_attrs.append(
                {"field": "Email Address", "existing_value": ex_email, "candidate_value": cand_email}
            )
        if cand_city and ex_city and not city_match:
            conflicting_attrs.append(
                {"field": "City / Location", "existing_value": lead.city, "candidate_value": city or ""}
            )

        if reg_exact:
            score = 97
        elif email_exact and org_sim >= 0.75:
            score = 95
        elif phone_exact and org_sim >= 0.72:
            score = 91
        else:
            weighted = (
                org_sim * 45.0
                + (1.0 if phone_exact else 0.0) * 20.0
                + (1.0 if email_exact else (0.75 if domain_match else 0.0)) * 20.0
                + (1.0 if city_match else 0.0) * 10.0
                + max(contact_sim, addr_sim) * 5.0
            )
            score = min(96, round(weighted))

        if score < threshold_pct:
            continue

        is_branch = (
            org_sim >= 0.75
            and not email_exact
            and (not city_match or any(w in organization_name.lower() for w in ("wing", "branch", "annex", "unit", "phase")))
        )
        recommended_resolution = (
            "Keep Separate — Link as Affiliated Multi-Campus / Wing"
            if is_branch and not reg_exact
            else "Human Review — Merge into Golden Record if Same Buying Unit"
        )

        matches.append(
            {
                "matched_lead_id": lead.id,
                "matched_lead_code": lead.lead_code,
                "golden_organization_name": ex_org_name,
                "similarity_pct": score,
                "match_classification": "Affiliated Campus / Wing" if is_branch else "Probable Entity Duplicate",
                "matching_attributes": matching_attrs,
                "conflicting_attributes": conflicting_attrs,
                "recommended_resolution": recommended_resolution,
                "auto_merged": False,
            }
        )

    matches.sort(key=lambda m: m["similarity_pct"], reverse=True)
    return matches
