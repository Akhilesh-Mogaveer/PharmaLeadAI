"""Cross-source conflict detection engine for pharmaceutical leads.

Identifies discrepancies between user submissions, document OCR, existing CRM records,
and registry benchmarks without automatically overwriting records or fabricating certainty.
"""

from __future__ import annotations
import uuid
import re
from typing import List, Optional, Dict, Any

from ..lead_intelligence.schemas import LeadRecord
from .schemas import ConflictSeverity, DataConflict, EvidenceRecord, SourceCategory
from .contact_verifier import check_domain_organization_alignment


def detect_lead_conflicts(
    lead: LeadRecord,
    evidence_chain: List[EvidenceRecord],
    crm_benchmark_lead: Optional[LeadRecord] = None,
    competing_leads_for_contact: Optional[List[LeadRecord]] = None,
) -> List[DataConflict]:
    """Detect factual inconsistencies across available multi-source evidence."""
    conflicts: List[DataConflict] = []

    org = lead.organization
    contact = lead.contact
    email = lead.email
    phone = lead.phone

    # 1. Organization Name Conflict (Comparing Lead vs Internal CRM Benchmark)
    if crm_benchmark_lead:
        crm_org = crm_benchmark_lead.organization
        if org.canonical_name and crm_org.canonical_name:
            if org.canonical_name.lower() != crm_org.canonical_name.lower():
                conflicts.append(
                    DataConflict(
                        conflict_id=f"CONF-ORG-NAME-{uuid.uuid4().hex[:6].upper()}",
                        field_name="organization_name",
                        observed_values={
                            "current_lead_input": org.normalized_name,
                            "crm_benchmark_record": crm_org.normalized_name,
                        },
                        severity=ConflictSeverity.CRITICAL,
                        explanation=f"Organization name '{org.normalized_name}' does not match existing CRM record '{crm_org.normalized_name}'.",
                        suggested_resolution="Verify whether this represents a re-branding, acquisition, or separate legal entity.",
                        requires_human_review=True,
                    )
                )

    # 2. Location / Address Conflict (Lead City vs CRM Benchmark or Claimed Territory)
    if crm_benchmark_lead and org.city and crm_benchmark_lead.organization.city:
        crm_city = crm_benchmark_lead.organization.city
        if org.city.strip().lower() != crm_city.strip().lower():
            conflicts.append(
                DataConflict(
                    conflict_id=f"CONF-LOC-{uuid.uuid4().hex[:6].upper()}",
                    field_name="city",
                    observed_values={
                        "lead_organization_city": org.city,
                        "crm_registered_city": crm_city,
                    },
                    severity=ConflictSeverity.WARNING,
                    explanation=f"Hospital location '{org.city}' conflicts with registered address in '{crm_city}'.",
                    suggested_resolution="Confirm if the physician operates out of a regional branch campus rather than main headquarters.",
                    requires_human_review=True,
                )
            )

    # Territory vs City Conflict
    if org.city and lead.territory:
        city_lower = org.city.lower()
        terr_lower = lead.territory.lower()
        # Common territory code matching (e.g. BLR for Bengaluru, BOM/MUM for Mumbai, DL for Delhi)
        known_territory_tokens = {
            "bengaluru": ["blr", "ka", "bangalore", "south"],
            "mumbai": ["bom", "mum", "mh", "west"],
            "delhi": ["del", "dl", "ncr", "north"],
            "hyderabad": ["hyd", "ts", "ap", "south"],
            "chennai": ["chn", "maa", "tn", "south"],
            "kolkata": ["kol", "ccu", "wb", "east"],
        }
        for city_key, tokens in known_territory_tokens.items():
            if city_key in city_lower:
                if not any(t in terr_lower for t in tokens):
                    conflicts.append(
                        DataConflict(
                            conflict_id=f"CONF-TERR-{uuid.uuid4().hex[:6].upper()}",
                            field_name="territory",
                            observed_values={
                                "organization_city": org.city,
                                "assigned_territory": lead.territory,
                            },
                            severity=ConflictSeverity.WARNING,
                            explanation=f"Hospital in '{org.city}' is assigned to incongruous territory '{lead.territory}'.",
                            suggested_resolution="Reassign lead to the appropriate geographical field sales cluster.",
                            requires_human_review=True,
                        )
                    )
                break

    # 3. Domain Mismatch Conflict (Email domain does not match claimed organization)
    if email.is_valid and not email.is_free_provider and org.canonical_name:
        is_aligned = check_domain_organization_alignment(email.domain, org.canonical_name)
        if not is_aligned and org.canonical_name != "Unknown Organization":
            conflicts.append(
                DataConflict(
                    conflict_id=f"CONF-DOMAIN-{uuid.uuid4().hex[:6].upper()}",
                    field_name="email_domain",
                    observed_values={
                        "claimed_organization": org.canonical_name,
                        "email_domain": email.domain,
                    },
                    severity=ConflictSeverity.WARNING,
                    explanation=f"Corporate email domain '@{email.domain}' does not align with organization '{org.canonical_name}'.",
                    suggested_resolution="Confirm if contact is an independent consultant, partner, or uses a parent group domain.",
                    requires_human_review=True,
                )
            )

    # 4. Duplicate Contact Cross-Affiliation Conflict (Same HCP across two different institutions)
    if competing_leads_for_contact:
        for comp_lead in competing_leads_for_contact:
            if comp_lead.lead_id != lead.lead_id:
                if comp_lead.organization.canonical_name.lower() != org.canonical_name.lower():
                    conflicts.append(
                        DataConflict(
                            conflict_id=f"CONF-CROSS-ORG-{uuid.uuid4().hex[:6].upper()}",
                            field_name="contact_affiliation",
                            observed_values={
                                f"lead_{lead.lead_id}": f"{contact.full_name} @ {org.canonical_name}",
                                f"lead_{comp_lead.lead_id}": f"{comp_lead.contact.full_name} @ {comp_lead.organization.canonical_name}",
                            },
                            severity=ConflictSeverity.CRITICAL,
                            explanation=f"Contact '{contact.full_name}' is concurrently listed under multiple healthcare organizations: '{org.canonical_name}' and '{comp_lead.organization.canonical_name}'.",
                            suggested_resolution="Verify contact's primary clinical affiliation or dual-visiting status.",
                            requires_human_review=True,
                        )
                    )
                    break

    # 5. Hospital Branch / Parent Network Contradiction
    if org.branch_name and crm_benchmark_lead and crm_benchmark_lead.organization.branch_name:
        if org.branch_name.lower() != crm_benchmark_lead.organization.branch_name.lower():
            if org.canonical_name.lower() == crm_benchmark_lead.organization.canonical_name.lower():
                conflicts.append(
                    DataConflict(
                        conflict_id=f"CONF-BRANCH-{uuid.uuid4().hex[:6].upper()}",
                        field_name="branch_name",
                        observed_values={
                            "new_lead_branch": org.branch_name,
                            "crm_existing_branch": crm_benchmark_lead.organization.branch_name,
                        },
                        severity=ConflictSeverity.INFO,
                        explanation=f"Different campuses reported for network '{org.canonical_name}': '{org.branch_name}' vs '{crm_benchmark_lead.organization.branch_name}'.",
                        suggested_resolution="Recognize as distinct campus accounts under parent network hierarchy.",
                        requires_human_review=False,
                    )
                )

    # 6. Conflicting Phone Numbers (Lead vs CRM Benchmark)
    if crm_benchmark_lead and phone.e164_format and crm_benchmark_lead.phone.e164_format:
        if phone.e164_format != crm_benchmark_lead.phone.e164_format:
            conflicts.append(
                DataConflict(
                    conflict_id=f"CONF-PHONE-{uuid.uuid4().hex[:6].upper()}",
                    field_name="phone",
                    observed_values={
                        "current_lead_phone": phone.e164_format,
                        "crm_benchmark_phone": crm_benchmark_lead.phone.e164_format,
                    },
                    severity=ConflictSeverity.WARNING,
                    explanation=f"Phone number '{phone.e164_format}' differs from existing CRM telephone '{crm_benchmark_lead.phone.e164_format}'.",
                    suggested_resolution="Verify if one is direct mobile and the other is hospital department landline.",
                    requires_human_review=True,
                )
            )

    # 7. Organization Type Contradiction
    if crm_benchmark_lead and org.organization_type and crm_benchmark_lead.organization.organization_type:
        type_a = org.organization_type.lower()
        type_b = crm_benchmark_lead.organization.organization_type.lower()
        if type_a != type_b:
            # Significant clash: e.g. Hospital vs Retail Pharmacy
            if ("hospital" in type_a and "pharmacy" in type_b) or ("pharmacy" in type_a and "hospital" in type_b):
                conflicts.append(
                    DataConflict(
                        conflict_id=f"CONF-ORG-TYPE-{uuid.uuid4().hex[:6].upper()}",
                        field_name="organization_type",
                        observed_values={
                            "current_lead_type": org.organization_type,
                            "crm_benchmark_type": crm_benchmark_lead.organization.organization_type,
                        },
                        severity=ConflictSeverity.CRITICAL,
                        explanation=f"Material institutional type clash: claimed '{org.organization_type}' but record states '{crm_benchmark_lead.organization.organization_type}'.",
                        suggested_resolution="Audit business registration certificates to establish true licensing category.",
                        requires_human_review=True,
                    )
                )

    return conflicts
