"""Opportunity risk analysis using overdue follow-ups, inactivity, and declining engagement."""

from datetime import date, datetime
from typing import Any, Dict, List, Optional, Sequence, Union


def _parse_iso_date(value: Any) -> Optional[date]:
    """Parse an ISO date or timestamp string into a date, returning None if unparseable."""
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    if not isinstance(value, str) or not value.strip():
        return None
    raw = value.strip()
    # Handle YYYY-MM-DD or YYYY-MM-DDTHH:MM:SS...
    date_part = raw[:10]
    try:
        return date.fromisoformat(date_part)
    except ValueError:
        return None


class OpportunityRiskAnalyzer:
    """Evaluates open opportunity risk from overdue tasks, inactivity, and engagement trends."""

    def analyze(
        self,
        opportunities: Optional[Sequence[Dict[str, Any]]],
        follow_up_tasks: Optional[Sequence[Dict[str, Any]]] = None,
        activity_events: Optional[Sequence[Dict[str, Any]]] = None,
        reference_date: Optional[Union[str, date]] = None,
    ) -> Dict[str, Any]:
        """Score open opportunities for slippage risk without fabricating missing signals."""
        ref_date = _parse_iso_date(reference_date) or date.today()
        opps = list(opportunities or [])
        tasks = list(follow_up_tasks or [])
        events = list(activity_events or [])

        open_opps = [
            opp for opp in opps if str(opp.get("stage", "")) not in {"Won", "Lost"}
        ]
        if not open_opps:
            return {
                "available": False if not opps else True,
                "reference_date": ref_date.isoformat(),
                "total_open_opportunities": 0,
                "by_risk_level": {"Critical": 0, "High": 0, "Medium": 0, "Low": 0},
                "high_or_critical_count": 0,
                "high_risk_pipeline_value": 0.0,
                "driver_counts": {
                    "overdue_followups": 0,
                    "inactivity": 0,
                    "declining_engagement": 0,
                    "stalled_stage": 0,
                },
                "opportunities": [],
            }

        assessed: List[Dict[str, Any]] = []
        driver_counts = {
            "overdue_followups": 0,
            "inactivity": 0,
            "declining_engagement": 0,
            "stalled_stage": 0,
        }
        by_level = {"Critical": 0, "High": 0, "Medium": 0, "Low": 0}

        for opp in open_opps:
            opp_id = opp.get("opportunity_id") or opp.get("id")
            lead_id = opp.get("lead_id") or opp.get("leadId")
            days_in_stage = int(opp.get("days_in_stage", opp.get("daysInStage", 0)) or 0)
            value = float(opp.get("estimated_value", opp.get("estimatedValueLakhs", 0.0)) or 0.0)

            risk_factors: List[str] = []

            # 1. Overdue Follow-ups (max 35 pts)
            linked_tasks = [
                t
                for t in tasks
                if (opp_id and (t.get("opportunity_id") or t.get("opportunityId")) == opp_id)
                or (lead_id and (t.get("lead_id") or t.get("leadId")) == lead_id)
            ]
            overdue_tasks = []
            max_days_overdue = 0
            for task in linked_tasks:
                status = str(task.get("status", "Upcoming"))
                if status == "Completed":
                    continue
                due = _parse_iso_date(task.get("due_date") or task.get("dueDate"))
                days_over = (ref_date - due).days if due is not None and due < ref_date else 0
                if status == "Overdue" or days_over > 0:
                    overdue_tasks.append(task)
                    if days_over > max_days_overdue:
                        max_days_overdue = days_over

            overdue_count = len(overdue_tasks)
            if overdue_count == 0:
                overdue_pts = 0
            elif overdue_count >= 3 or max_days_overdue >= 14:
                overdue_pts = 35
            elif overdue_count == 2 or max_days_overdue >= 7:
                overdue_pts = 28
            else:
                overdue_pts = 20

            if overdue_count > 0:
                driver_counts["overdue_followups"] += 1
                detail = (
                    f" (up to {max_days_overdue} day(s) overdue)"
                    if max_days_overdue > 0
                    else ""
                )
                risk_factors.append(f"{overdue_count} overdue follow-up task(s){detail}.")

            # 2. Inactivity & Stage Stall (max 35 pts)
            explicit_inactive = opp.get("days_since_last_activity")
            if isinstance(explicit_inactive, int) and not isinstance(explicit_inactive, bool):
                days_inactive: Optional[int] = max(0, explicit_inactive)
            else:
                candidate_dates: List[date] = []
                opp_last = _parse_iso_date(opp.get("last_activity_at") or opp.get("lastActivity"))
                if opp_last is not None:
                    candidate_dates.append(opp_last)
                for ev in events:
                    ev_opp = ev.get("opportunity_id") or ev.get("opportunityId")
                    ev_lead = ev.get("lead_id") or ev.get("leadId")
                    if (opp_id and ev_opp == opp_id) or (lead_id and ev_lead == lead_id):
                        ev_date = _parse_iso_date(ev.get("timestamp"))
                        if ev_date is not None:
                            candidate_dates.append(ev_date)
                days_inactive = (
                    max(0, (ref_date - max(candidate_dates)).days)
                    if candidate_dates
                    else None
                )

            inactivity_pts = 0
            if days_inactive is not None:
                if days_inactive >= 14:
                    inactivity_pts = 35
                elif days_inactive >= 7:
                    inactivity_pts = 22
                elif days_inactive >= 4:
                    inactivity_pts = 10
                if days_inactive >= 7:
                    driver_counts["inactivity"] += 1
                    risk_factors.append(f"No recorded activity for {days_inactive} day(s).")

            if days_in_stage >= 14:
                driver_counts["stalled_stage"] += 1
                inactivity_pts = max(inactivity_pts, 25)
                risk_factors.append(
                    f"Stalled in stage '{opp.get('stage')}' for {days_in_stage} day(s)."
                )

            # 3. Declining Engagement (max 30 pts)
            eng_history = [
                float(v)
                for v in (opp.get("engagement_history") or [])
                if isinstance(v, (int, float)) and not isinstance(v, bool)
            ]
            prev_eng = opp.get("previous_engagement_score")
            curr_eng = opp.get("engagement_score")
            if len(eng_history) >= 2:
                prev_val, curr_val = eng_history[-2], eng_history[-1]
            elif (
                isinstance(prev_eng, (int, float))
                and not isinstance(prev_eng, bool)
                and isinstance(curr_eng, (int, float))
                and not isinstance(curr_eng, bool)
            ):
                prev_val, curr_val = float(prev_eng), float(curr_eng)
            else:
                prev_val, curr_val = None, None

            engagement_pts = 0
            engagement_drop_pct: Optional[float] = None
            engagement_trend = "Unavailable"
            if prev_val is not None and curr_val is not None:
                if prev_val > 0 and curr_val < prev_val:
                    engagement_drop_pct = round(((prev_val - curr_val) / prev_val) * 100.0, 2)
                    engagement_trend = "Declining"
                    driver_counts["declining_engagement"] += 1
                    if engagement_drop_pct >= 30.0:
                        engagement_pts = 30
                    elif engagement_drop_pct >= 15.0:
                        engagement_pts = 20
                    else:
                        engagement_pts = 12
                    risk_factors.append(
                        f"Engagement declined by {engagement_drop_pct}% ({prev_val} -> {curr_val})."
                    )
                elif curr_val > prev_val:
                    engagement_drop_pct = 0.0
                    engagement_trend = "Improving"
                else:
                    engagement_drop_pct = 0.0
                    engagement_trend = "Stable"

            total_risk = min(100, overdue_pts + inactivity_pts + engagement_pts)
            if total_risk >= 70:
                risk_level = "Critical"
            elif total_risk >= 45:
                risk_level = "High"
            elif total_risk >= 20:
                risk_level = "Medium"
            else:
                risk_level = "Low"

            by_level[risk_level] += 1

            if overdue_count > 0:
                recommended_action = "Escalate and complete overdue follow-up task(s) immediately."
            elif days_inactive is not None and days_inactive >= 7:
                recommended_action = "Schedule stakeholder re-engagement outreach."
            elif engagement_trend == "Declining":
                recommended_action = "Review technical objections and trigger executive sponsor check-in."
            elif days_in_stage >= 14:
                recommended_action = "Audit stage blocker with Regional Sales Manager."
            else:
                recommended_action = "On track; maintain scheduled cadence."

            assessed.append(
                {
                    "opportunity_id": opp_id,
                    "lead_id": lead_id,
                    "organization_name": opp.get("organization_name") or opp.get("organizationName"),
                    "stage": opp.get("stage"),
                    "assigned_rep_id": opp.get("assigned_rep_id") or opp.get("assignedRepId"),
                    "estimated_value": value,
                    "risk_score": total_risk,
                    "risk_level": risk_level,
                    "overdue_followups_count": overdue_count,
                    "max_days_overdue": max_days_overdue,
                    "days_inactive": days_inactive,
                    "days_in_stage": days_in_stage,
                    "engagement_trend": engagement_trend,
                    "engagement_drop_pct": engagement_drop_pct,
                    "risk_factors": risk_factors if risk_factors else ["No active risk triggers."],
                    "recommended_action": recommended_action,
                }
            )

        assessed.sort(key=lambda item: (-item["risk_score"], -item["estimated_value"]))
        high_or_critical = [
            item for item in assessed if item["risk_level"] in {"High", "Critical"}
        ]

        return {
            "available": True,
            "reference_date": ref_date.isoformat(),
            "total_open_opportunities": len(assessed),
            "by_risk_level": by_level,
            "high_or_critical_count": len(high_or_critical),
            "high_risk_pipeline_value": round(
                sum(item["estimated_value"] for item in high_or_critical), 2
            ),
            "driver_counts": driver_counts,
            "opportunities": assessed,
        }
