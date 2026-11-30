"""Integration adapters bridging PharmaLeadAI frontend/upstream schemas and Member 4 models."""

from typing import Any, Dict, List

from ..leads.lead import Lead
from ..representatives.representative import Representative


def _map_frontend_status(raw_status: Any, assigned_rep_id: Any) -> str:
    """Map frontend LeadStatus values into Member 4 assignment_status values."""
    if not raw_status:
        return "Assigned" if assigned_rep_id else "Unassigned"
    normalized = str(raw_status).strip().lower()
    mapping = {
        "new": "Unassigned",
        "enriched": "Unassigned",
        "duplicate review": "Unassigned",
        "qualified": "Unassigned",
        "unassigned": "Unassigned",
        "assigned": "Assigned",
        "converted": "Converted",
        "won": "Converted",
        "disqualified": "Lost",
        "lost": "Lost",
        "escalated": "Escalated",
    }
    return mapping.get(normalized, "Assigned" if assigned_rep_id else "Unassigned")


def adapt_lead_payload(payload: Dict[str, Any]) -> Lead:
    """Convert either native Member 4 dict or frontend/upstream Lead schema into Lead."""
    if not isinstance(payload, dict):
        raise TypeError("payload must be a dictionary.")

    # Support both native snake_case and frontend/CRM camelCase keys
    lead_id = payload.get("lead_id") or payload.get("id")
    customer_name = payload.get("customer_name") or payload.get("organizationName")
    territory = payload.get("territory") or payload.get("city")
    product = (
        payload.get("product")
        or payload.get("therapeuticArea")
        or payload.get("productInterest")
    )
    customer_type = payload.get("customer_type") or payload.get("entityType")
    priority = payload.get("priority")

    missing = [
        name
        for name, val in (
            ("lead_id/id", lead_id),
            ("customer_name/organizationName", customer_name),
            ("territory/city", territory),
            ("product/therapeuticArea", product),
            ("customer_type/entityType", customer_type),
            ("priority", priority),
        )
        if not val
    ]
    if missing:
        raise ValueError(f"Missing required lead fields: {', '.join(missing)}")

    assigned_rep_id = payload.get("assigned_rep_id")
    if assigned_rep_id is None:
        assigned_rep_id = payload.get("assignedRepId")

    raw_status = payload.get("assignment_status") or payload.get("status")
    assignment_status = _map_frontend_status(raw_status, assigned_rep_id)

    estimated_value = payload.get(
        "estimated_value", payload.get("estimatedPotentialINR", 0.0)
    )
    qualification_score = payload.get(
        "qualification_score", payload.get("qualificationScore")
    )

    return Lead(
        lead_id=lead_id,
        customer_name=customer_name,
        territory=territory,
        product=product,
        customer_type=customer_type,
        priority=priority,
        customer_id=payload.get("customer_id") or payload.get("organizationId"),
        lead_source=payload.get("lead_source") or payload.get("leadSource"),
        city=payload.get("city"),
        contact_name=payload.get("contact_name") or payload.get("contactName"),
        contact_email=payload.get("contact_email") or payload.get("contactEmail"),
        assigned_rep_id=assigned_rep_id,
        assignment_status=assignment_status,
        outcome=payload.get("outcome"),
        estimated_value=float(estimated_value or 0.0),
        qualification_score=qualification_score,
        notes=payload.get("notes", ""),
        created_at=payload.get("created_at") or payload.get("createdAt"),
    )


def adapt_representative_payload(payload: Dict[str, Any]) -> Representative:
    """Convert either native Member 4 dict or frontend Representative schema into Representative."""
    if not isinstance(payload, dict):
        raise TypeError("payload must be a dictionary.")

    rep_id = payload.get("representative_id") or payload.get("id")
    name = payload.get("name")
    territory = payload.get("territory") or payload.get("city")

    if not rep_id or not name or not territory:
        raise ValueError(
            "Representative payload requires representative_id/id, name, and territory/city."
        )

    # Build product_specialization from either native list or primary + secondary specialties
    if "product_specialization" in payload:
        specialties = list(payload["product_specialization"] or [])
    else:
        specialties = []
        primary = payload.get("primarySpecialty")
        if primary:
            specialties.append(primary)
        for sec in payload.get("secondarySpecialties") or []:
            if sec and sec not in specialties:
                specialties.append(sec)

    segments = list(
        payload.get("customer_segment_expertise")
        or payload.get("segmentFocus")
        or []
    )
    active_workload = int(payload.get("active_workload", payload.get("activeLeads", 0)))
    maximum_capacity = int(payload.get("maximum_capacity", payload.get("maxCapacity", 0)))

    raw_avail = payload.get("availability", True)
    if isinstance(raw_avail, bool):
        availability = raw_avail
    elif isinstance(raw_avail, str):
        availability = raw_avail.strip().lower() not in {"on leave", "unavailable", "false", "0"}
    else:
        raise ValueError("availability must be a boolean or status string.")

    relationships = list(
        payload.get("previous_customer_relationships")
        or payload.get("existingOrgIds")
        or []
    )

    perf_history = dict(payload.get("performance_history") or {})
    if not perf_history:
        if "conversionRatePct" in payload:
            perf_history["conversion_rate"] = float(payload["conversionRatePct"])
        if "avgResponseHours" in payload:
            perf_history["avg_response_hours"] = float(payload["avgResponseHours"])

    return Representative(
        representative_id=rep_id,
        name=name,
        territory=territory,
        product_specialization=specialties,
        customer_segment_expertise=segments,
        active_workload=active_workload,
        maximum_capacity=maximum_capacity,
        availability=availability,
        previous_customer_relationships=relationships,
        performance_history=perf_history,
    )


def to_frontend_lead(lead: Lead) -> Dict[str, Any]:
    """Serialize Lead with both canonical snake_case and frontend camelCase keys."""
    data = lead.to_dict()
    data.update(
        {
            "id": lead.lead_id,
            "organizationId": lead.customer_id,
            "organizationName": lead.customer_name,
            "therapeuticArea": lead.product,
            "entityType": lead.customer_type,
            "leadSource": lead.lead_source,
            "assignedRepId": lead.assigned_rep_id,
            "estimatedPotentialINR": lead.estimated_value,
            "qualificationScore": lead.qualification_score,
            "status": lead.assignment_status,
        }
    )
    return data


def to_frontend_representative(rep: Representative) -> Dict[str, Any]:
    """Serialize Representative with both canonical snake_case and frontend camelCase keys."""
    if not rep.availability:
        avail_label = "On Leave"
    elif not rep.has_capacity():
        avail_label = "At Capacity"
    elif rep.get_remaining_capacity() <= 1:
        avail_label = "Near Capacity"
    else:
        avail_label = "Available"

    data = rep.to_dict()
    primary = rep.product_specialization[0] if rep.product_specialization else None
    secondary: List[str] = (
        list(rep.product_specialization[1:]) if len(rep.product_specialization) > 1 else []
    )
    data.update(
        {
            "id": rep.representative_id,
            "primarySpecialty": primary,
            "secondarySpecialties": secondary,
            "segmentFocus": list(rep.customer_segment_expertise),
            "activeLeads": rep.active_workload,
            "maxCapacity": rep.maximum_capacity,
            "availabilityLabel": avail_label,
            "existingOrgIds": list(rep.previous_customer_relationships),
            "conversionRatePct": rep.performance_history.get("conversion_rate"),
        }
    )
    return data


VALID_OPPORTUNITY_STAGES = {
    "New",
    "Qualified",
    "Assigned",
    "Contacted",
    "Meeting Scheduled",
    "Negotiation",
    "Won",
    "Lost",
}


def adapt_opportunity_payload(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Normalize an Opportunity dict (frontend camelCase or Python snake_case) with validation."""
    if not isinstance(payload, dict):
        raise TypeError("opportunity payload must be a dictionary.")

    opp_id = payload.get("opportunity_id") or payload.get("id")
    if not isinstance(opp_id, str) or not opp_id.strip():
        raise ValueError("opportunity_id/id must be a non-empty string.")

    raw_stage = payload.get("stage", "New")
    if not isinstance(raw_stage, str) or not raw_stage.strip():
        raise ValueError("stage must be a non-empty string.")
    stage_lookup = {s.lower(): s for s in VALID_OPPORTUNITY_STAGES}
    stage = stage_lookup.get(raw_stage.strip().lower())
    if stage is None:
        raise ValueError(
            f"Invalid opportunity stage '{raw_stage}'. "
            f"Allowed: {', '.join(sorted(VALID_OPPORTUNITY_STAGES))}."
        )

    value = payload.get("estimated_value", payload.get("estimatedValueLakhs", 0.0))
    if isinstance(value, bool) or not isinstance(value, (int, float)) or value < 0:
        raise ValueError("estimated_value/estimatedValueLakhs must be a non-negative number.")

    days_in_stage = payload.get("days_in_stage", payload.get("daysInStage", 0))
    if isinstance(days_in_stage, bool) or not isinstance(days_in_stage, int) or days_in_stage < 0:
        raise ValueError("days_in_stage/daysInStage must be a non-negative integer.")

    lead_id = payload.get("lead_id") or payload.get("leadId")
    org_name = payload.get("organization_name") or payload.get("organizationName")
    org_id = payload.get("organization_id") or payload.get("organizationId")
    assigned_rep_id = payload.get("assigned_rep_id") or payload.get("assignedRepId")
    assigned_rep_name = payload.get("assigned_rep_name") or payload.get("assignedRepName")
    therapeutic_area = (
        payload.get("therapeutic_area")
        or payload.get("therapeuticArea")
        or payload.get("product")
    )
    city = payload.get("city")

    engagement_score = payload.get("engagement_score", payload.get("engagementScore"))
    if engagement_score is not None and (
        isinstance(engagement_score, bool)
        or not isinstance(engagement_score, (int, float))
        or engagement_score < 0
    ):
        raise ValueError("engagement_score must be a non-negative number.")

    prev_engagement = payload.get(
        "previous_engagement_score", payload.get("previousEngagementScore")
    )
    if prev_engagement is not None and (
        isinstance(prev_engagement, bool)
        or not isinstance(prev_engagement, (int, float))
        or prev_engagement < 0
    ):
        raise ValueError("previous_engagement_score must be a non-negative number.")

    days_inactive = payload.get(
        "days_since_last_activity", payload.get("daysSinceLastActivity")
    )
    if days_inactive is not None and (
        isinstance(days_inactive, bool)
        or not isinstance(days_inactive, int)
        or days_inactive < 0
    ):
        raise ValueError("days_since_last_activity must be a non-negative integer.")

    engagement_history = list(
        payload.get("engagement_history") or payload.get("engagementHistory") or []
    )

    return {
        "opportunity_id": opp_id.strip(),
        "id": opp_id.strip(),
        "lead_id": lead_id,
        "leadId": lead_id,
        "organization_id": org_id,
        "organizationId": org_id,
        "organization_name": org_name,
        "organizationName": org_name,
        "city": city,
        "therapeutic_area": therapeutic_area,
        "therapeuticArea": therapeutic_area,
        "product_interest": payload.get("product_interest") or payload.get("productInterest"),
        "estimated_value": float(value),
        "estimatedValueLakhs": float(value),
        "assigned_rep_id": assigned_rep_id,
        "assignedRepId": assigned_rep_id,
        "assigned_rep_name": assigned_rep_name,
        "assignedRepName": assigned_rep_name,
        "stage": stage,
        "days_in_stage": days_in_stage,
        "daysInStage": days_in_stage,
        "last_activity_at": payload.get("last_activity_at") or payload.get("lastActivity"),
        "days_since_last_activity": days_inactive,
        "next_follow_up": payload.get("next_follow_up") or payload.get("nextFollowUp"),
        "engagement_score": float(engagement_score) if engagement_score is not None else None,
        "previous_engagement_score": (
            float(prev_engagement) if prev_engagement is not None else None
        ),
        "engagement_history": engagement_history,
        "history": list(payload.get("history") or []),
    }


VALID_TASK_STATUSES = {"Upcoming", "Overdue", "Completed"}


def adapt_task_payload(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Normalize a FollowUpTask dict (frontend camelCase or Python snake_case)."""
    if not isinstance(payload, dict):
        raise TypeError("task payload must be a dictionary.")

    task_id = payload.get("task_id") or payload.get("id")
    title = payload.get("title")
    due_date = payload.get("due_date") or payload.get("dueDate")
    if not task_id or not isinstance(task_id, str) or not task_id.strip():
        raise ValueError("task_id/id must be a non-empty string.")
    if not title or not isinstance(title, str) or not title.strip():
        raise ValueError("title must be a non-empty string.")
    if not due_date or not isinstance(due_date, str) or not due_date.strip():
        raise ValueError("due_date/dueDate must be a non-empty ISO date string.")

    raw_status = payload.get("status", "Upcoming")
    status_lookup = {s.lower(): s for s in VALID_TASK_STATUSES}
    status = status_lookup.get(str(raw_status).strip().lower())
    if status is None:
        raise ValueError(
            f"Invalid task status '{raw_status}'. Allowed: {', '.join(sorted(VALID_TASK_STATUSES))}."
        )

    lead_id = payload.get("lead_id") or payload.get("leadId")
    opp_id = payload.get("opportunity_id") or payload.get("opportunityId")
    org_name = payload.get("organization_name") or payload.get("organizationName")
    rep_id = payload.get("assigned_rep_id") or payload.get("assignedRepId")
    rep_name = payload.get("assigned_rep_name") or payload.get("assignedRepName")
    task_type = payload.get("task_type") or payload.get("type") or "Follow-up Call"
    completed_at = payload.get("completed_at") or payload.get("completedAt")

    return {
        "task_id": task_id.strip(),
        "id": task_id.strip(),
        "title": title.strip(),
        "task_type": str(task_type),
        "type": str(task_type),
        "lead_id": lead_id,
        "leadId": lead_id,
        "opportunity_id": opp_id,
        "opportunityId": opp_id,
        "organization_name": org_name,
        "organizationName": org_name,
        "assigned_rep_id": rep_id,
        "assignedRepId": rep_id,
        "assigned_rep_name": rep_name,
        "assignedRepName": rep_name,
        "priority": payload.get("priority"),
        "due_date": due_date.strip(),
        "dueDate": due_date.strip(),
        "status": status,
        "notes": payload.get("notes", ""),
        "completed_at": completed_at,
        "completedAt": completed_at,
    }


def adapt_activity_payload(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Normalize an ActivityEvent dict (frontend camelCase or Python snake_case)."""
    if not isinstance(payload, dict):
        raise TypeError("activity payload must be a dictionary.")

    event_id = payload.get("event_id") or payload.get("id")
    title = payload.get("title")
    timestamp = payload.get("timestamp")
    if not event_id or not isinstance(event_id, str) or not event_id.strip():
        raise ValueError("event_id/id must be a non-empty string.")
    if not title or not isinstance(title, str) or not title.strip():
        raise ValueError("title must be a non-empty string.")
    if not timestamp or not isinstance(timestamp, str) or not timestamp.strip():
        raise ValueError("timestamp must be a non-empty string.")

    lead_id = payload.get("lead_id") or payload.get("leadId")
    opp_id = payload.get("opportunity_id") or payload.get("opportunityId")
    org_name = payload.get("organization_name") or payload.get("organizationName")
    return {
        "event_id": event_id.strip(),
        "id": event_id.strip(),
        "lead_id": lead_id,
        "leadId": lead_id,
        "opportunity_id": opp_id,
        "opportunityId": opp_id,
        "organization_name": org_name,
        "organizationName": org_name,
        "category": str(payload.get("category", "Opportunity")),
        "title": title.strip(),
        "description": str(payload.get("description", "")),
        "actor": str(payload.get("actor", "System")),
        "timestamp": timestamp.strip(),
    }
