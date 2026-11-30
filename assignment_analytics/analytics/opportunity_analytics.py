"""Opportunity, pipeline, funnel, rep performance, and risk analytics."""

from statistics import median
from typing import Any, Dict, List, Optional, Sequence, Union

from ..assignment.assignment_engine import AssignmentEngine
from ..conflict_detection.conflict_detector import compute_fairness_metrics
from ..integration.adapters import adapt_opportunity_payload
from ..leads.lead import Lead
from ..representatives.representative import Representative
from .risk_analyzer import OpportunityRiskAnalyzer


class OpportunityAnalytics:
    """Computes pipeline, funnel, performance, workload, and risk analytics from real records."""

    def __init__(
        self,
        assignment_engine: Optional[AssignmentEngine] = None,
        risk_analyzer: Optional[OpportunityRiskAnalyzer] = None,
    ) -> None:
        self.engine = assignment_engine or AssignmentEngine()
        self.risk_analyzer = risk_analyzer or OpportunityRiskAnalyzer()

    def generate_report(
        self,
        leads: Sequence[Lead],
        representatives: Sequence[Representative],
        assignment_decisions: Optional[Sequence[Dict[str, Any]]] = None,
        opportunities: Optional[Sequence[Dict[str, Any]]] = None,
        follow_up_tasks: Optional[Sequence[Dict[str, Any]]] = None,
        activity_events: Optional[Sequence[Dict[str, Any]]] = None,
        reference_date: Optional[Union[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Generate comprehensive analytics strictly from supplied records without inventing data."""
        total_leads = len(leads)
        assigned_leads = [lead for lead in leads if lead.is_assigned()]
        unassigned_leads = [lead for lead in leads if not lead.is_assigned()]

        leads_by_territory = self._group_counts(leads, lambda l: l.territory)
        leads_by_product = self._group_counts(leads, lambda l: l.product)
        leads_by_priority = self._group_counts(leads, lambda l: l.priority)

        rep_map = {rep.representative_id: rep for rep in representatives}
        assigned_per_rep: Dict[str, int] = {}
        leads_by_rep: Dict[str, List[Lead]] = {}
        for lead in assigned_leads:
            if lead.assigned_rep_id:
                assigned_per_rep[lead.assigned_rep_id] = (
                    assigned_per_rep.get(lead.assigned_rep_id, 0) + 1
                )
                leads_by_rep.setdefault(lead.assigned_rep_id, []).append(lead)

        rep_workload: List[Dict[str, Any]] = []
        for rep in representatives:
            remaining = rep.get_remaining_capacity()
            utilization = round(rep.get_capacity_utilization(), 2)
            rep_workload.append(
                {
                    "representative_id": rep.representative_id,
                    "name": rep.name,
                    "territory": rep.territory,
                    "availability": rep.availability,
                    "active_workload": rep.active_workload,
                    "maximum_capacity": rep.maximum_capacity,
                    "remaining_capacity": remaining,
                    "utilization_pct": utilization,
                    "assigned_leads_in_dataset": assigned_per_rep.get(rep.representative_id, 0),
                }
            )

        normalized_opps = (
            [adapt_opportunity_payload(item) for item in opportunities]
            if opportunities
            else []
        )

        assignment_distribution = self._build_assignment_distribution(
            assigned_leads, unassigned_leads, representatives, assigned_per_rep
        )
        matching_score_analysis = self._analyze_matching_scores(
            assigned_leads, rep_map, assignment_decisions
        )
        opportunity_pipeline = self._analyze_opportunity_pipeline(normalized_opps)
        lead_funnel = self._analyze_lead_funnel(leads, opportunity_pipeline)
        opportunity_risk_analysis = self.risk_analyzer.analyze(
            normalized_opps,
            follow_up_tasks=follow_up_tasks,
            activity_events=activity_events,
            reference_date=reference_date,
        )
        representative_performance = self._analyze_representative_performance(
            representatives,
            leads_by_rep,
            assignment_decisions,
            normalized_opps,
            follow_up_tasks,
        )
        risk_indicators = self._compute_risk_indicators(
            leads,
            unassigned_leads,
            assigned_leads,
            representatives,
            rep_map,
            matching_score_analysis,
            opportunity_pipeline,
            opportunity_risk_analysis,
        )
        conversion_metrics = self._compute_conversion_metrics(leads)

        total_estimated_value = round(sum(lead.estimated_value for lead in leads), 2)

        return {
            "summary": {
                "total_leads": total_leads,
                "assigned_leads": len(assigned_leads),
                "unassigned_leads": len(unassigned_leads),
                "assignment_rate_pct": round((len(assigned_leads) / total_leads) * 100.0, 2)
                if total_leads
                else 0.0,
                "total_representatives": len(representatives),
                "available_representatives": sum(
                    1 for rep in representatives if rep.is_available_for_assignment()
                ),
                "total_estimated_value": total_estimated_value,
            },
            "leads_by_territory": leads_by_territory,
            "leads_by_product": leads_by_product,
            "leads_by_priority": leads_by_priority,
            "lead_funnel": lead_funnel,
            "representative_workload": rep_workload,
            "representative_performance": representative_performance,
            "assignment_distribution": assignment_distribution,
            "matching_score_analysis": matching_score_analysis,
            "opportunity_pipeline": opportunity_pipeline,
            "opportunity_risk_analysis": opportunity_risk_analysis,
            "risk_indicators": risk_indicators,
            "conversion_metrics": conversion_metrics,
        }

    @staticmethod
    def _group_counts(leads: Sequence[Lead], key_fn) -> Dict[str, int]:
        counts: Dict[str, int] = {}
        for lead in leads:
            key = key_fn(lead)
            counts[key] = counts.get(key, 0) + 1
        return counts

    @staticmethod
    def _analyze_lead_funnel(
        leads: Sequence[Lead], opportunity_pipeline: Dict[str, Any]
    ) -> Dict[str, Any]:
        """Compute lead-to-pipeline funnel stages and conversion percentages from real records."""
        total = len(leads)
        scored = sum(1 for lead in leads if lead.qualification_score is not None)
        qualified = sum(
            1
            for lead in leads
            if lead.qualification_score is not None and lead.qualification_score >= 65
        )
        assigned = sum(1 for lead in leads if lead.is_assigned())
        active_pipeline = opportunity_pipeline.get("active_pipeline_count", 0)
        won = opportunity_pipeline.get("won_count", 0)

        def _pct(num: int, den: int) -> Optional[float]:
            if den <= 0:
                return None
            return round((num / den) * 100.0, 2)

        return {
            "total_captured": total,
            "scored_count": scored,
            "qualified_count": qualified,
            "assigned_count": assigned,
            "active_pipeline_count": active_pipeline,
            "closed_won_count": won,
            "conversion_rates_pct": {
                "capture_to_qualified": _pct(qualified, total),
                "qualified_to_assigned": _pct(assigned, qualified),
                "capture_to_assigned": _pct(assigned, total),
                "assigned_to_pipeline": _pct(active_pipeline, assigned),
                "pipeline_to_won": _pct(won, active_pipeline),
            },
            "stages": [
                {"stage": "Captured Leads", "count": total},
                {"stage": "Scored", "count": scored},
                {"stage": "Qualified (≥65)", "count": qualified},
                {"stage": "Rep Assigned", "count": assigned},
                {"stage": "Active Pipeline", "count": active_pipeline},
                {"stage": "Closed Won", "count": won},
            ],
        }

    @staticmethod
    def _build_assignment_distribution(
        assigned_leads: Sequence[Lead],
        unassigned_leads: Sequence[Lead],
        representatives: Sequence[Representative],
        assigned_per_rep: Dict[str, int],
    ) -> Dict[str, Any]:
        total_leads = len(assigned_leads) + len(unassigned_leads)
        by_representative: List[Dict[str, Any]] = []
        for rep in representatives:
            count = assigned_per_rep.get(rep.representative_id, 0)
            by_representative.append(
                {
                    "representative_id": rep.representative_id,
                    "representative_name": rep.name,
                    "assigned_count": count,
                    "share_of_total_leads_pct": round((count / total_leads) * 100.0, 2)
                    if total_leads
                    else 0.0,
                }
            )

        fairness = compute_fairness_metrics(representatives)
        return {
            "by_representative": by_representative,
            "unassigned_count": len(unassigned_leads),
            "fairness": {
                "utilization_spread_pct": fairness["utilization_spread_pct"],
                "std_dev_utilization_pct": fairness["std_dev_utilization_pct"],
                "jain_fairness_index": fairness["jain_fairness_index"],
            },
        }

    def _analyze_representative_performance(
        self,
        representatives: Sequence[Representative],
        leads_by_rep: Dict[str, List[Lead]],
        assignment_decisions: Optional[Sequence[Dict[str, Any]]],
        normalized_opps: Sequence[Dict[str, Any]],
        follow_up_tasks: Optional[Sequence[Dict[str, Any]]],
    ) -> List[Dict[str, Any]]:
        """Summarize per-rep historical performance, pipeline output, tasks, and recorded outcomes."""
        decision_scores_by_rep: Dict[str, List[float]] = {}
        if assignment_decisions:
            for decision in assignment_decisions:
                rep_id = decision.get("representative_id") or decision.get("selected_rep_id")
                score = decision.get("match_score")
                if rep_id and isinstance(score, (int, float)) and not isinstance(score, bool):
                    decision_scores_by_rep.setdefault(rep_id, []).append(float(score))

        def _optional_num(history: Dict[str, Any], key: str) -> Optional[float]:
            val = history.get(key)
            if isinstance(val, (int, float)) and not isinstance(val, bool) and val >= 0:
                return float(val)
            return None

        tasks = list(follow_up_tasks or [])
        results: List[Dict[str, Any]] = []
        for rep in representatives:
            history = rep.performance_history if isinstance(rep.performance_history, dict) else {}
            rep_leads = leads_by_rep.get(rep.representative_id, [])

            rep_scores = decision_scores_by_rep.get(rep.representative_id)
            if rep_scores is None:
                rep_scores = [
                    self.engine.evaluate_candidate(lead, rep).total_score
                    for lead in rep_leads
                ]
            avg_match = (
                round(sum(rep_scores) / len(rep_scores), 2) if rep_scores else None
            )

            rep_opps = [
                opp
                for opp in normalized_opps
                if (opp.get("assigned_rep_id") or opp.get("assignedRepId")) == rep.representative_id
            ]
            active_rep_opps = [opp for opp in rep_opps if opp["stage"] != "Lost"]
            won_rep_opps = [opp for opp in rep_opps if opp["stage"] == "Won"]

            overdue_rep_tasks = sum(
                1
                for t in tasks
                if (t.get("assigned_rep_id") or t.get("assignedRepId")) == rep.representative_id
                and str(t.get("status", "")) == "Overdue"
            )

            outcome_leads = [
                lead
                for lead in rep_leads
                if lead.outcome is not None or lead.assignment_status in {"Converted", "Lost"}
            ]
            if outcome_leads:
                converted = sum(
                    1
                    for lead in outcome_leads
                    if lead.outcome in {"Won", "Converted"}
                    or lead.assignment_status == "Converted"
                )
                lost = sum(
                    1
                    for lead in outcome_leads
                    if lead.outcome in {"Lost", "Disqualified"}
                    or lead.assignment_status == "Lost"
                )
                outcomes_block: Dict[str, Any] = {
                    "available": True,
                    "outcomes_recorded": len(outcome_leads),
                    "converted_count": converted,
                    "lost_count": lost,
                    "conversion_rate_pct": round((converted / len(outcome_leads)) * 100.0, 2),
                }
            else:
                outcomes_block = {
                    "available": False,
                    "outcomes_recorded": 0,
                    "converted_count": None,
                    "lost_count": None,
                    "conversion_rate_pct": None,
                }

            results.append(
                {
                    "representative_id": rep.representative_id,
                    "name": rep.name,
                    "territory": rep.territory,
                    "has_performance_history": bool(history),
                    "performance_history": dict(history),
                    "reported_conversion_rate_pct": _optional_num(history, "conversion_rate"),
                    "reported_sales": _optional_num(history, "sales"),
                    "reported_avg_response_hours": _optional_num(history, "avg_response_hours"),
                    "assigned_leads_count": len(rep_leads),
                    "average_match_score": avg_match,
                    "active_pipeline_count": len(active_rep_opps),
                    "active_pipeline_value": round(
                        sum(opp["estimated_value"] for opp in active_rep_opps), 2
                    ),
                    "won_deals_count": len(won_rep_opps),
                    "won_value": round(
                        sum(opp["estimated_value"] for opp in won_rep_opps), 2
                    ),
                    "overdue_tasks_count": overdue_rep_tasks,
                    "recorded_outcomes": outcomes_block,
                }
            )
        return results

    @staticmethod
    def _analyze_opportunity_pipeline(
        normalized: Sequence[Dict[str, Any]],
    ) -> Dict[str, Any]:
        """Compute opportunity pipeline, stage, value, ageing buckets, and stalled deals."""
        if not normalized:
            return {
                "available": False,
                "total_opportunities": 0,
                "active_pipeline_count": 0,
                "open_opportunities_count": 0,
                "won_count": 0,
                "lost_count": 0,
                "total_active_pipeline_value": None,
                "open_pipeline_value": None,
                "won_value": None,
                "average_deal_value": None,
                "by_stage": {},
                "by_territory": {},
                "ageing_buckets": [],
                "stalled_count": 0,
                "stalled_opportunities": [],
                "note": "No opportunity pipeline records supplied.",
            }

        by_stage: Dict[str, int] = {}
        by_territory: Dict[str, float] = {}
        for opp in normalized:
            by_stage[opp["stage"]] = by_stage.get(opp["stage"], 0) + 1
            if opp["stage"] != "Lost":
                terr = opp.get("city") or "Unspecified"
                by_territory[terr] = round(by_territory.get(terr, 0.0) + opp["estimated_value"], 2)

        active_opps = [opp for opp in normalized if opp["stage"] != "Lost"]
        open_opps = [
            opp for opp in normalized if opp["stage"] not in {"Won", "Lost"}
        ]
        won_opps = [opp for opp in normalized if opp["stage"] == "Won"]
        lost_count = sum(1 for opp in normalized if opp["stage"] == "Lost")
        total_active_value = round(sum(opp["estimated_value"] for opp in active_opps), 2)
        open_value = round(sum(opp["estimated_value"] for opp in open_opps), 2)
        won_value = round(sum(opp["estimated_value"] for opp in won_opps), 2)

        ageing_buckets = [
            {
                "bucket": "0–3 Days",
                "count": sum(1 for opp in open_opps if opp["days_in_stage"] <= 3),
                "fill": "#0D9488",
            },
            {
                "bucket": "4–7 Days",
                "count": sum(1 for opp in open_opps if 4 <= opp["days_in_stage"] <= 7),
                "fill": "#1E3A6A",
            },
            {
                "bucket": "8–13 Days",
                "count": sum(1 for opp in open_opps if 8 <= opp["days_in_stage"] <= 13),
                "fill": "#6366F1",
            },
            {
                "bucket": "14+ Days (Stalled)",
                "count": sum(1 for opp in open_opps if opp["days_in_stage"] >= 14),
                "fill": "#D97706",
            },
        ]

        stalled_opportunities = [
            {
                "opportunity_id": opp["opportunity_id"],
                "lead_id": opp["lead_id"],
                "organization_name": opp["organization_name"],
                "stage": opp["stage"],
                "days_in_stage": opp["days_in_stage"],
                "estimated_value": opp["estimated_value"],
                "assigned_rep_id": opp["assigned_rep_id"],
            }
            for opp in open_opps
            if opp["days_in_stage"] >= 14
        ]

        return {
            "available": True,
            "total_opportunities": len(normalized),
            "active_pipeline_count": len(active_opps),
            "open_opportunities_count": len(open_opps),
            "won_count": len(won_opps),
            "lost_count": lost_count,
            "total_active_pipeline_value": total_active_value,
            "open_pipeline_value": open_value,
            "won_value": won_value,
            "average_deal_value": round(total_active_value / len(active_opps), 2)
            if active_opps
            else 0.0,
            "by_stage": by_stage,
            "by_territory": by_territory,
            "ageing_buckets": ageing_buckets,
            "stalled_count": len(stalled_opportunities),
            "stalled_opportunities": stalled_opportunities,
        }

    def _analyze_matching_scores(
        self,
        assigned_leads: Sequence[Lead],
        rep_map: Dict[str, Representative],
        assignment_decisions: Optional[Sequence[Dict[str, Any]]],
    ) -> Dict[str, Any]:
        scores: List[float] = []
        low_score_assignments: List[Dict[str, Any]] = []

        if assignment_decisions:
            for decision in assignment_decisions:
                score = decision.get("match_score")
                if isinstance(score, (int, float)) and not isinstance(score, bool):
                    scores.append(float(score))
                    if score < 60.0:
                        low_score_assignments.append(
                            {
                                "lead_id": decision.get("lead_id"),
                                "representative_id": decision.get("representative_id")
                                or decision.get("selected_rep_id"),
                                "match_score": float(score),
                            }
                        )
        else:
            for lead in assigned_leads:
                if lead.assigned_rep_id and lead.assigned_rep_id in rep_map:
                    ev = self.engine.evaluate_candidate(lead, rep_map[lead.assigned_rep_id])
                    scores.append(ev.total_score)
                    if ev.total_score < 60.0:
                        low_score_assignments.append(
                            {
                                "lead_id": lead.lead_id,
                                "representative_id": lead.assigned_rep_id,
                                "match_score": ev.total_score,
                            }
                        )

        if not scores:
            return {
                "sample_size": 0,
                "average_score": None,
                "min_score": None,
                "max_score": None,
                "median_score": None,
                "distribution": {"high_80_plus": 0, "medium_60_to_79": 0, "low_below_60": 0},
                "low_score_assignments": [],
            }

        return {
            "sample_size": len(scores),
            "average_score": round(sum(scores) / len(scores), 2),
            "min_score": round(min(scores), 2),
            "max_score": round(max(scores), 2),
            "median_score": round(float(median(scores)), 2),
            "distribution": {
                "high_80_plus": sum(1 for s in scores if s >= 80.0),
                "medium_60_to_79": sum(1 for s in scores if 60.0 <= s < 80.0),
                "low_below_60": sum(1 for s in scores if s < 60.0),
            },
            "low_score_assignments": low_score_assignments,
        }

    @staticmethod
    def _compute_risk_indicators(
        leads: Sequence[Lead],
        unassigned_leads: Sequence[Lead],
        assigned_leads: Sequence[Lead],
        representatives: Sequence[Representative],
        rep_map: Dict[str, Representative],
        matching_score_analysis: Dict[str, Any],
        opportunity_pipeline: Dict[str, Any],
        opportunity_risk_analysis: Dict[str, Any],
    ) -> Dict[str, Any]:
        risks: List[Dict[str, Any]] = []

        unassigned_high = [
            lead.lead_id for lead in unassigned_leads if lead.priority in {"High", "Hot"}
        ]
        if unassigned_high:
            risks.append(
                {
                    "code": "UNASSIGNED_HIGH_PRIORITY",
                    "severity": "high",
                    "count": len(unassigned_high),
                    "lead_ids": unassigned_high,
                    "message": f"{len(unassigned_high)} high-priority lead(s) remain unassigned.",
                }
            )

        overloaded_reps = [
            rep.representative_id
            for rep in representatives
            if rep.get_capacity_utilization() >= 90.0
        ]
        if overloaded_reps:
            risks.append(
                {
                    "code": "HIGH_CAPACITY_SATURATION",
                    "severity": "medium",
                    "count": len(overloaded_reps),
                    "representative_ids": overloaded_reps,
                    "message": f"{len(overloaded_reps)} representative(s) are at >=90% capacity.",
                }
            )

        unavailable_with_leads = [
            lead.lead_id
            for lead in assigned_leads
            if lead.assigned_rep_id in rep_map and not rep_map[lead.assigned_rep_id].availability
        ]
        if unavailable_with_leads:
            risks.append(
                {
                    "code": "ASSIGNED_TO_UNAVAILABLE_REP",
                    "severity": "high",
                    "count": len(unavailable_with_leads),
                    "lead_ids": unavailable_with_leads,
                    "message": (
                        f"{len(unavailable_with_leads)} lead(s) are assigned to unavailable representatives."
                    ),
                }
            )

        lead_territories = {lead.territory for lead in leads}
        covered_territories = {
            rep.territory for rep in representatives if rep.is_available_for_assignment()
        }
        uncovered = sorted(
            t
            for t in lead_territories
            if not any(
                t.lower() == c.lower() or t.lower() in c.lower() or c.lower() in t.lower()
                for c in covered_territories
            )
        )
        if uncovered:
            risks.append(
                {
                    "code": "TERRITORY_COVERAGE_GAP",
                    "severity": "high",
                    "count": len(uncovered),
                    "territories": uncovered,
                    "message": f"No available capacity in territory/territories: {', '.join(uncovered)}.",
                }
            )

        low_scores = matching_score_analysis.get("low_score_assignments", [])
        if low_scores:
            risks.append(
                {
                    "code": "LOW_MATCH_SCORE_ASSIGNMENTS",
                    "severity": "medium",
                    "count": len(low_scores),
                    "assignments": low_scores,
                    "message": f"{len(low_scores)} assignment(s) scored below 60/100.",
                }
            )

        stalled_opps = opportunity_pipeline.get("stalled_opportunities", [])
        if stalled_opps:
            risks.append(
                {
                    "code": "STALLED_OPPORTUNITIES",
                    "severity": "medium",
                    "count": len(stalled_opps),
                    "opportunity_ids": [o["opportunity_id"] for o in stalled_opps],
                    "message": f"{len(stalled_opps)} open opportunity/opportunities stalled >= 14 days.",
                }
            )

        drivers = opportunity_risk_analysis.get("driver_counts", {})
        if drivers.get("overdue_followups", 0) > 0:
            risks.append(
                {
                    "code": "OVERDUE_FOLLOWUPS",
                    "severity": "high",
                    "count": drivers["overdue_followups"],
                    "message": f"{drivers['overdue_followups']} open opportunity/opportunities have overdue follow-up tasks.",
                }
            )
        if drivers.get("inactivity", 0) > 0:
            risks.append(
                {
                    "code": "PROLONGED_INACTIVITY",
                    "severity": "high",
                    "count": drivers["inactivity"],
                    "message": f"{drivers['inactivity']} open opportunity/opportunities show >=7 days of inactivity.",
                }
            )
        if drivers.get("declining_engagement", 0) > 0:
            risks.append(
                {
                    "code": "DECLINING_ENGAGEMENT",
                    "severity": "medium",
                    "count": drivers["declining_engagement"],
                    "message": f"{drivers['declining_engagement']} open opportunity/opportunities show declining engagement scores.",
                }
            )

        if any(r["severity"] == "high" for r in risks):
            overall_level = "High"
        elif risks:
            overall_level = "Medium"
        else:
            overall_level = "Low"

        return {
            "overall_risk_level": overall_level,
            "total_risk_flags": len(risks),
            "indicators": risks,
        }

    @staticmethod
    def _compute_conversion_metrics(leads: Sequence[Lead]) -> Dict[str, Any]:
        """Compute conversion metrics ONLY when actual outcome data is recorded."""
        leads_with_outcomes = [
            lead
            for lead in leads
            if lead.outcome is not None or lead.assignment_status in {"Converted", "Lost"}
        ]
        if not leads_with_outcomes:
            return {
                "available": False,
                "outcomes_recorded": 0,
                "converted_count": None,
                "lost_count": None,
                "conversion_rate_pct": None,
                "note": "No actual outcome records exist; conversion metrics are omitted.",
            }

        converted = sum(
            1
            for lead in leads_with_outcomes
            if (lead.outcome in {"Won", "Converted"}) or lead.assignment_status == "Converted"
        )
        lost = sum(
            1
            for lead in leads_with_outcomes
            if (lead.outcome in {"Lost", "Disqualified"}) or lead.assignment_status == "Lost"
        )
        total_decided = len(leads_with_outcomes)
        return {
            "available": True,
            "outcomes_recorded": total_decided,
            "converted_count": converted,
            "lost_count": lost,
            "conversion_rate_pct": round((converted / total_decided) * 100.0, 2)
            if total_decided
            else 0.0,
            "note": "Computed strictly from recorded lead outcomes.",
        }
