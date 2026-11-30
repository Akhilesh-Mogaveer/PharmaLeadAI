"""Duplicate detection and branch relationship matching for healthcare leads.

Implements exact matching (email/phone/canonical org+contact), fuzzy string matching
via RapidFuzz, and enterprise hospital branch / multi-campus network identification.
"""

from __future__ import annotations
from typing import List, Dict, Optional, Tuple
try:
    from rapidfuzz import fuzz
    RAPIDFUZZ_AVAILABLE = True
except ImportError:
    RAPIDFUZZ_AVAILABLE = False
    import difflib

from .schemas import (
    LeadRecord,
    DuplicateMatch,
    DuplicateMatchType,
)


def string_similarity(s1: Optional[str], s2: Optional[str]) -> float:
    """Calculate normalized string similarity score [0.0, 1.0]."""
    if not s1 or not s2:
        return 0.0
    s1_clean = s1.strip().lower()
    s2_clean = s2.strip().lower()
    if s1_clean == s2_clean:
        return 1.0

    if RAPIDFUZZ_AVAILABLE:
        # Use token sort ratio to handle word reorderings gracefully
        ratio = fuzz.token_sort_ratio(s1_clean, s2_clean) / 100.0
    else:
        matcher = difflib.SequenceMatcher(None, s1_clean, s2_clean)
        ratio = matcher.ratio()

    return round(float(ratio), 4)


def compare_leads(
    lead_a: LeadRecord,
    lead_b: LeadRecord,
    fuzzy_threshold: float = 0.82,
) -> DuplicateMatch:
    """Compare two lead records and determine duplicate or branch network status."""
    if lead_a.lead_id == lead_b.lead_id:
        return DuplicateMatch(
            match_type=DuplicateMatchType.NO_MATCH,
            matched_lead_id=lead_b.lead_id,
            matched_organization_name=lead_b.organization.canonical_name,
            overall_confidence=0.0,
            explanation="Same record comparison",
            is_duplicate=False,
        )

    # 1. Exact Match Checks
    # Exact Email Match
    if (
        lead_a.email.is_valid
        and lead_b.email.is_valid
        and lead_a.email.normalized_email
        and lead_a.email.normalized_email == lead_b.email.normalized_email
    ):
        return DuplicateMatch(
            match_type=DuplicateMatchType.EXACT_MATCH,
            matched_lead_id=lead_b.lead_id,
            matched_organization_name=lead_b.organization.canonical_name,
            overall_confidence=1.0,
            field_similarities={"email": 1.0},
            explanation=f"Exact institutional email match: {lead_a.email.normalized_email}",
            is_duplicate=True,
        )

    # Exact Phone Match
    if (
        lead_a.phone.is_valid
        and lead_b.phone.is_valid
        and lead_a.phone.e164_format
        and lead_a.phone.e164_format == lead_b.phone.e164_format
    ):
        return DuplicateMatch(
            match_type=DuplicateMatchType.EXACT_MATCH,
            matched_lead_id=lead_b.lead_id,
            matched_organization_name=lead_b.organization.canonical_name,
            overall_confidence=0.98,
            field_similarities={"phone": 1.0},
            explanation=f"Exact phone number match: {lead_a.phone.e164_format}",
            is_duplicate=True,
        )

    # Compute component similarities
    org_sim = string_similarity(lead_a.organization.canonical_name, lead_b.organization.canonical_name)
    contact_sim = string_similarity(lead_a.contact.full_name, lead_b.contact.full_name)
    city_sim = string_similarity(lead_a.organization.city, lead_b.organization.city)
    domain_sim = string_similarity(lead_a.email.domain, lead_b.email.domain) if (lead_a.email.domain and not lead_a.email.is_free_provider) else 0.0

    field_scores = {
        "organization": org_sim,
        "contact": contact_sim,
        "city": city_sim,
        "domain": domain_sim,
    }

    # 2. Fuzzy Duplicate Match
    # If organization and contact are both highly similar, it is a duplicate person/account!
    if org_sim >= 0.80 and contact_sim >= 0.70:
        return DuplicateMatch(
            match_type=DuplicateMatchType.FUZZY_MATCH,
            matched_lead_id=lead_b.lead_id,
            matched_organization_name=lead_b.organization.canonical_name,
            overall_confidence=round(0.5 * org_sim + 0.5 * contact_sim, 4),
            field_similarities=field_scores,
            explanation=(
                f"Fuzzy duplicate detected across organization ('{lead_a.organization.canonical_name}' vs '{lead_b.organization.canonical_name}', {org_sim:.0%}) "
                f"and contact ('{lead_a.contact.full_name}' vs '{lead_b.contact.full_name}', {contact_sim:.0%})."
            ),
            is_duplicate=True,
        )

    # 3. Branch Relationship Detection
    # If parent organization matches strongly (>= 0.85), but contacts differ and branches/cities differ
    branch_a = lead_a.organization.branch_name
    branch_b = lead_b.organization.branch_name
    branch_sim = string_similarity(branch_a, branch_b)
    has_branch_difference = (
        (branch_a and branch_b and branch_sim < 0.70)
        or (branch_a and not branch_b)
        or (not branch_a and branch_b)
        or (lead_a.organization.city and lead_b.organization.city and city_sim < 0.70)
    )

    if org_sim >= 0.85 and has_branch_difference and contact_sim < 0.75:
        return DuplicateMatch(
            match_type=DuplicateMatchType.BRANCH_RELATIONSHIP,
            matched_lead_id=lead_b.lead_id,
            matched_organization_name=lead_b.organization.canonical_name,
            overall_confidence=round(org_sim, 4),
            field_similarities=field_scores,
            explanation=(
                f"Identified as affiliated branch/campus of '{lead_b.organization.canonical_name}'. "
                f"Branch A: '{branch_a or 'Main'}', Branch B: '{branch_b or 'Main'}'."
            ),
            is_duplicate=False,  # Not a duplicate person/account, but a linked institutional campus!
        )

    # 4. Composite Fuzzy Duplicate Threshold
    # Weighted composite score: Org (40%), Contact (35%), City (15%), Domain (10%)
    composite_score = (
        0.40 * org_sim +
        0.35 * contact_sim +
        0.15 * city_sim +
        0.10 * domain_sim
    )

    # If organization and contact are both highly similar
    if org_sim >= 0.82 and contact_sim >= 0.78:
        return DuplicateMatch(
            match_type=DuplicateMatchType.FUZZY_MATCH,
            matched_lead_id=lead_b.lead_id,
            matched_organization_name=lead_b.organization.canonical_name,
            overall_confidence=round(composite_score, 4),
            field_similarities=field_scores,
            explanation=(
                f"Fuzzy duplicate detected across organization ('{lead_a.organization.canonical_name}' vs '{lead_b.organization.canonical_name}', {org_sim:.0%}) "
                f"and contact ('{lead_a.contact.full_name}' vs '{lead_b.contact.full_name}', {contact_sim:.0%})."
            ),
            is_duplicate=True,
        )

    if composite_score >= fuzzy_threshold:
        return DuplicateMatch(
            match_type=DuplicateMatchType.FUZZY_MATCH,
            matched_lead_id=lead_b.lead_id,
            matched_organization_name=lead_b.organization.canonical_name,
            overall_confidence=round(composite_score, 4),
            field_similarities=field_scores,
            explanation=f"High composite similarity ({composite_score:.2f}) meeting threshold {fuzzy_threshold:.2f}.",
            is_duplicate=True,
        )

    return DuplicateMatch(
        match_type=DuplicateMatchType.NO_MATCH,
        matched_lead_id=lead_b.lead_id,
        matched_organization_name=lead_b.organization.canonical_name,
        overall_confidence=round(composite_score, 4),
        field_similarities=field_scores,
        explanation="No significant duplicate or branch match found.",
        is_duplicate=False,
    )


def find_duplicates(
    new_lead: LeadRecord,
    existing_leads: List[LeadRecord],
    fuzzy_threshold: float = 0.82,
) -> List[DuplicateMatch]:
    """Scan existing leads and return all detected exact duplicates, fuzzy matches, and branch relations."""
    matches: List[DuplicateMatch] = []

    for existing in existing_leads:
        match_result = compare_leads(new_lead, existing, fuzzy_threshold=fuzzy_threshold)
        if match_result.match_type != DuplicateMatchType.NO_MATCH:
            matches.append(match_result)

    # Sort matches by overall confidence descending
    matches.sort(key=lambda m: m.overall_confidence, reverse=True)
    return matches
