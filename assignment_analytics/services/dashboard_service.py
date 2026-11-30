"""Unified dashboard data service layer compatible with PharmaLeadAI REST contracts."""

from typing import Any, Dict, List, Optional, Sequence

from ..analytics.opportunity_analytics import OpportunityAnalytics
from ..assignment.assignment_engine import AssignmentEngine, AssignmentWeights
from ..conflict_detection.conflict_detector import ConflictDetector
from ..integration.adapters import (
    adapt_lead_payload,
    adapt_opportunity_payload,
    adapt_representative_payload,
    to_frontend_lead,
    to_frontend_representative,
)
from ..leads.lead import Lead
from ..leads.lead_manager import LeadManager
from ..optimization.ortools_optimizer import AssignmentOptimizer
from ..representatives.representative import Representative
from ..representatives.representative_manager import RepresentativeManager
from ..simulation.scenario_simulator import ScenarioSimulator, SimulationScenario


def parse_assignment_weights(raw: Optional[Dict[str, Any]]) -> Optional[AssignmentWeights]:
    """Parse either Python snake_case or Frontend camelCase weight dictionaries."""
    if not raw:
        return None
    return AssignmentWeights(
        territory=float(raw.get("territory", 25.0)),
        product_specialization=float(
            raw.get("product_specialization", raw.get("therapeuticSpecialization", 25.0))
        ),
        customer_expertise=float(
            raw.get("customer_expertise", raw.get("customerSegmentExpertise", 15.0))
        ),
        capacity=float(raw.get("capacity", raw.get("spareCapacity", 15.0))),
        previous_relationship=float(
            raw.get("previous_relationship", raw.get("previousRelationship", 10.0))
        ),
        performance=float(raw.get("performance", raw.get("recentPerformance", 10.0))),
    )


class DashboardService:
    """Facade coordinating leads, reps, opportunities, assignment, optimization, conflicts, analytics, and simulation."""

    def __init__(
        self,
        lead_manager: Optional[LeadManager] = None,
        representative_manager: Optional[RepresentativeManager] = None,
        assignment_engine: Optional[AssignmentEngine] = None,
        conflict_detector: Optional[ConflictDetector] = None,
        optimizer: Optional[AssignmentOptimizer] = None,
        analytics: Optional[OpportunityAnalytics] = None,
        simulator: Optional[ScenarioSimulator] = None,
        opportunities: Optional[Sequence[Dict[str, Any]]] = None,
    ) -> None:
        self.lead_manager = lead_manager or LeadManager()
        self.representative_manager = representative_manager or RepresentativeManager()
        self.assignment_engine = assignment_engine or AssignmentEngine()
        self.conflict_detector = conflict_detector or ConflictDetector()
        self.optimizer = optimizer or AssignmentOptimizer(assignment_engine=self.assignment_engine)
        self.analytics = analytics or OpportunityAnalytics(assignment_engine=self.assignment_engine)
        self.simulator = simulator or ScenarioSimulator()
        self._opportunities: Dict[str, Dict[str, Any]] = {}
        if opportunities:
            self.set_opportunities(opportunities)

    # ------------------------------------------------------------------
    # Lead Endpoints (GET/POST /api/leads, GET/PUT /api/leads/{id})
    # ------------------------------------------------------------------
    def list_leads(
        self,
        territory: Optional[str] = None,
        product: Optional[str] = None,
        priority: Optional[str] = None,
        assignment_status: Optional[str] = None,
    ) -> Dict[str, Any]:
        leads = self.lead_manager.list_leads(
            territory=territory,
            product=product,
            priority=priority,
            assignment_status=assignment_status,
        )
        return {
            "count": len(leads),
            "summary": self.lead_manager.get_status_summary(),
            "items": [to_frontend_lead(lead) for lead in leads],
        }

    def create_lead(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        lead = adapt_lead_payload(payload)
        self.lead_manager.add_lead(lead)
        return to_frontend_lead(lead)

    def get_lead(self, lead_id: str) -> Dict[str, Any]:
        lead = self.lead_manager.get_lead(lead_id)
        if lead is None:
            raise KeyError(f"Lead '{lead_id}' not found.")
        return to_frontend_lead(lead)

    def update_lead(self, lead_id: str, updates: Dict[str, Any]) -> Dict[str, Any]:
        lead = self.lead_manager.update_lead(lead_id, **updates)
        return to_frontend_lead(lead)

    # ------------------------------------------------------------------
    # Representative Endpoints (GET/POST /api/representatives, GET/PUT /{id})
    # ------------------------------------------------------------------
    @staticmethod
    def _serialize_rep(rep: Representative) -> Dict[str, Any]:
        return to_frontend_representative(rep)

    def add_representative(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        rep = adapt_representative_payload(payload)
        if self.representative_manager.get_representative(rep.representative_id) is not None:
            raise ValueError(
                f"Duplicate representative ID '{rep.representative_id}' already exists."
            )
        self.representative_manager.add_representative(rep)
        return self._serialize_rep(rep)

    def list_representatives(self, only_available: bool = False) -> Dict[str, Any]:
        reps = (
            self.representative_manager.get_available_representatives()
            if only_available
            else self.representative_manager.get_all_representatives()
        )
        return {
            "count": len(reps),
            "items": [self._serialize_rep(rep) for rep in reps],
        }

    def get_representative(self, representative_id: str) -> Dict[str, Any]:
        rep = self.representative_manager.get_representative(representative_id)
        if rep is None:
            raise KeyError(f"Representative '{representative_id}' not found.")
        return self._serialize_rep(rep)

    def update_representative(
        self, representative_id: str, updates: Dict[str, Any]
    ) -> Dict[str, Any]:
        normalized_updates = dict(updates)
        if "maxCapacity" in normalized_updates and "maximum_capacity" not in normalized_updates:
            normalized_updates["maximum_capacity"] = normalized_updates.pop("maxCapacity")
        if "activeLeads" in normalized_updates and "active_workload" not in normalized_updates:
            normalized_updates["active_workload"] = normalized_updates.pop("activeLeads")
        if isinstance(normalized_updates.get("availability"), str):
            normalized_updates["availability"] = (
                normalized_updates["availability"].strip().lower()
                not in {"on leave", "unavailable", "false", "0"}
            )
        rep = self.representative_manager.update_representative(
            representative_id, **normalized_updates
        )
        return self._serialize_rep(rep)

    # ------------------------------------------------------------------
    # Opportunity Endpoints (GET/POST /api/opportunities)
    # ------------------------------------------------------------------
    def set_opportunities(self, opportunities: Sequence[Dict[str, Any]]) -> None:
        self._opportunities = {}
        for item in opportunities:
            self.add_opportunity(item)

    def add_opportunity(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        opp = adapt_opportunity_payload(payload)
        opp_id = opp["opportunity_id"]
        if opp_id in self._opportunities:
            raise ValueError(f"Duplicate opportunity ID '{opp_id}' already exists.")
        self._opportunities[opp_id] = opp
        return dict(opp)

    def list_opportunities(self) -> Dict[str, Any]:
        items = list(self._opportunities.values())
        return {
            "count": len(items),
            "items": items,
        }

    # ------------------------------------------------------------------
    # Assignment Endpoints (POST /api/assignments/recommend, approve, batch)
    # ------------------------------------------------------------------
    def recommend_assignments(
        self,
        lead_id: str,
        weights: Optional[Dict[str, Any]] = None,
        include_ineligible: bool = True,
    ) -> Dict[str, Any]:
        lead = self.lead_manager.get_lead(lead_id)
        if lead is None:
            raise KeyError(f"Lead '{lead_id}' not found.")

        reps = self.representative_manager.get_all_representatives()
        parsed_weights = parse_assignment_weights(weights)
        ranked = self.assignment_engine.rank_representatives(
            lead, reps, include_ineligible=include_ineligible, weights=parsed_weights
        )
        best = next((ev for ev in ranked if ev.eligible), None)

        candidates = []
        for ev in ranked:
            candidates.append(
                {
                    **ev.to_dict(),
                    "repId": ev.representative_id,
                    "repName": ev.representative_name,
                    "totalMatchScore": ev.total_score,
                    "matchReasons": ev.reasons,
                    "constraintFailures": ev.constraint_failures,
                    "currentLoad": ev.active_workload,
                    "maxCapacity": ev.maximum_capacity,
                }
            )

        return {
            "lead_id": lead.lead_id,
            "customer_name": lead.customer_name,
            "already_assigned": lead.is_assigned(),
            "current_assigned_rep_id": lead.assigned_rep_id,
            "recommended_rep_id": best.representative_id if best else None,
            "recommended_rep_name": best.representative_name if best else None,
            "explanation": self.assignment_engine.explain_decision(lead, best, ranked),
            "candidates": candidates,
        }

    def approve_assignment(
        self,
        lead_id: str,
        representative_id: Optional[str] = None,
        auto_select: bool = False,
        weights: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        lead = self.lead_manager.get_lead(lead_id)
        if lead is None:
            raise KeyError(f"Lead '{lead_id}' not found.")
        if lead.is_assigned():
            raise ValueError(
                f"Lead '{lead_id}' is already assigned to '{lead.assigned_rep_id}'."
            )

        reps = self.representative_manager.get_all_representatives()
        if auto_select or not representative_id:
            decision = self.assignment_engine.assign_lead(
                lead, reps, commit=True, weights=parse_assignment_weights(weights)
            )
            return decision.to_dict()

        rep = self.representative_manager.get_representative(representative_id)
        if rep is None:
            raise KeyError(f"Representative '{representative_id}' not found.")
        if not rep.availability:
            raise ValueError(f"Representative '{representative_id}' is not available.")
        if not rep.has_capacity():
            raise ValueError(
                f"Representative '{representative_id}' has reached maximum capacity ({rep.maximum_capacity})."
            )

        ev = self.assignment_engine.evaluate_candidate(
            lead, rep, weights=parse_assignment_weights(weights)
        )
        lead.assign_to(rep.representative_id)
        rep.active_workload += 1

        return {
            "lead_id": lead.lead_id,
            "assigned": True,
            "status": "assigned",
            "selected_rep_id": rep.representative_id,
            "selected_rep_name": rep.name,
            "match_score": ev.total_score,
            "breakdown": ev.breakdown,
            "reasons": ev.reasons,
            "explanation": (
                f"Approved assignment of {lead.lead_id} to {rep.name} "
                f"({rep.representative_id}) with match score {ev.total_score}/100."
            ),
        }

    def batch_assign(
        self,
        lead_ids: Optional[Sequence[str]] = None,
        weights: Optional[Dict[str, Any]] = None,
        commit: bool = True,
    ) -> Dict[str, Any]:
        all_leads = self.lead_manager.get_all_leads()
        if lead_ids is not None:
            id_set = set(lead_ids)
            target_leads = [lead for lead in all_leads if lead.lead_id in id_set]
        else:
            target_leads = all_leads
        reps = self.representative_manager.get_all_representatives()
        return self.assignment_engine.assign_batch(
            target_leads,
            reps,
            commit=commit,
            weights=parse_assignment_weights(weights),
        )

    # ------------------------------------------------------------------
    # Optimization & Conflict Endpoints
    # ------------------------------------------------------------------
    def optimize_assignments(
        self,
        lead_ids: Optional[Sequence[str]] = None,
        weights: Optional[Dict[str, Any]] = None,
        commit: bool = False,
        force_fallback: bool = False,
    ) -> Dict[str, Any]:
        all_leads = self.lead_manager.get_all_leads()
        if lead_ids is not None:
            id_set = set(lead_ids)
            target_leads = [lead for lead in all_leads if lead.lead_id in id_set]
        else:
            target_leads = all_leads

        reps = self.representative_manager.get_all_representatives()
        parsed_weights = parse_assignment_weights(weights)
        return self.optimizer.optimize_assignments(
            target_leads,
            reps,
            commit=commit,
            force_fallback=force_fallback,
            weights=parsed_weights,
        )

    def get_conflict_report(
        self, proposed_assignments: Optional[Sequence[Dict[str, str]]] = None
    ) -> Dict[str, Any]:
        leads = self.lead_manager.get_all_leads()
        reps = self.representative_manager.get_all_representatives()
        return self.conflict_detector.detect_conflicts(
            leads, reps, proposed_assignments=proposed_assignments
        )

    # ------------------------------------------------------------------
    # Analytics Endpoint (GET /api/analytics/overview)
    # ------------------------------------------------------------------
    def get_analytics_overview(self) -> Dict[str, Any]:
        leads = self.lead_manager.get_all_leads()
        reps = self.representative_manager.get_all_representatives()
        opportunities = list(self._opportunities.values())
        decisions = [
            d.to_dict() for d in self.assignment_engine.assignment_history if d.assigned
        ]
        report = self.analytics.generate_report(
            leads,
            reps,
            assignment_decisions=decisions or None,
            opportunities=opportunities or None,
        )
        report["conflicts"] = self.conflict_detector.detect_conflicts(leads, reps)

        # Build frontend-compatible analytics structures from real records only
        opp_pipe = report["opportunity_pipeline"]
        scored_leads = [
            lead.qualification_score
            for lead in leads
            if lead.qualification_score is not None
        ]
        mean_qual_score = (
            round(sum(scored_leads) / len(scored_leads)) if scored_leads else None
        )

        report["kpis"] = {
            "totalLeads": report["summary"]["total_leads"],
            "assignedLeads": report["summary"]["assigned_leads"],
            "unassignedLeads": report["summary"]["unassigned_leads"],
            "totalPipelineLakhs": opp_pipe["total_active_pipeline_value"],
            "totalOpportunities": opp_pipe["total_opportunities"],
            "meanQualificationScore": mean_qual_score,
            "stalledOpportunitiesCount": opp_pipe["stalled_count"],
        }

        qualified_count = sum(
            1
            for lead in leads
            if lead.qualification_score is not None and lead.qualification_score >= 65
        )
        report["funnelMetrics"] = [
            {"stage": "Captured Leads", "count": len(leads), "fill": "#1E3A6A"},
            {
                "stage": "Qualified (≥65)",
                "count": qualified_count,
                "fill": "#0D9488",
            },
            {
                "stage": "Rep Assigned",
                "count": report["summary"]["assigned_leads"],
                "fill": "#0F766E",
            },
            {
                "stage": "Active Pipeline",
                "count": opp_pipe["active_pipeline_count"],
                "fill": "#4F46E5",
            },
            {
                "stage": "Closed Won",
                "count": opp_pipe["won_count"],
                "fill": "#059669",
            },
        ]

        report["repWorkloadData"] = [
            {
                "representativeId": rep.representative_id,
                "name": (
                    f"{rep.name.split()[0]} {rep.name.split()[1][0]}."
                    if len(rep.name.split()) > 1
                    else rep.name
                ),
                "fullName": rep.name,
                "city": rep.territory,
                "activeLeads": rep.active_workload,
                "spareCapacity": max(0, rep.get_remaining_capacity()),
                "conversionRate": rep.performance_history.get("conversion_rate")
                if isinstance(rep.performance_history, dict)
                else None,
            }
            for rep in reps
        ]

        entity_counts: Dict[str, Dict[str, Any]] = {}
        for lead in leads:
            bucket = entity_counts.setdefault(
                lead.customer_type, {"entity": lead.customer_type, "leads": 0, "progressed": 0}
            )
            bucket["leads"] += 1
            if lead.is_assigned() or lead.assignment_status == "Converted":
                bucket["progressed"] += 1
        report["conversionByEntity"] = list(entity_counts.values())

        source_counts: Dict[str, Dict[str, Any]] = {}
        for lead in leads:
            source_name = lead.lead_source or "Unspecified"
            bucket = source_counts.setdefault(
                source_name,
                {"name": source_name, "count": 0, "_scores": []},
            )
            bucket["count"] += 1
            if lead.qualification_score is not None:
                bucket["_scores"].append(lead.qualification_score)
        report["conversionBySource"] = [
            {
                "name": entry["name"],
                "count": entry["count"],
                "avgScore": round(sum(entry["_scores"]) / len(entry["_scores"]))
                if entry["_scores"]
                else None,
            }
            for entry in source_counts.values()
        ]

        report["ageingBuckets"] = opp_pipe["ageing_buckets"]
        report["representativeLeaderboard"] = [
            {
                "id": item["representative_id"],
                "name": item["name"],
                "territory": item["territory"],
                "conversionRatePct": item["reported_conversion_rate_pct"],
                "avgResponseHours": item["reported_avg_response_hours"],
                "assignedLeadsCount": item["assigned_leads_count"],
                "averageMatchScore": item["average_match_score"],
            }
            for item in report["representative_performance"]
        ]
        report["predictiveIntelligence"] = {
            "available": False,
            "modelStatus": "NOT_CONNECTED",
            "note": "No trained predictive ML model is connected; propensity scores are not fabricated.",
        }

        return report

    # ------------------------------------------------------------------
    # Simulation Endpoints
    # ------------------------------------------------------------------
    def simulate_scenario(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        scenario = SimulationScenario(
            name=payload.get("name", "Custom Simulation"),
            strategy=payload.get("strategy", "optimized"),
            capacity_overrides=payload.get("capacity_overrides", {}),
            capacity_delta=int(payload.get("capacity_delta", 0)),
            workload_overrides=payload.get("workload_overrides", {}),
            workload_delta=int(payload.get("workload_delta", 0)),
            availability_overrides=payload.get("availability_overrides", {}),
            weights=parse_assignment_weights(payload.get("weights")),
            strict_territory=bool(payload.get("strict_territory", True)),
            include_already_assigned=bool(payload.get("include_already_assigned", False)),
        )
        return self.simulator.run_scenario(
            self.lead_manager.get_all_leads(),
            self.representative_manager.get_all_representatives(),
            scenario,
        )

    def compare_scenarios(
        self, scenarios_payload: Optional[Sequence[Dict[str, Any]]] = None
    ) -> Dict[str, Any]:
        scenarios = None
        if scenarios_payload is not None:
            scenarios = [
                SimulationScenario(
                    name=item.get("name", f"Scenario {idx + 1}"),
                    strategy=item.get("strategy", "optimized"),
                    capacity_overrides=item.get("capacity_overrides", {}),
                    capacity_delta=int(item.get("capacity_delta", 0)),
                    workload_overrides=item.get("workload_overrides", {}),
                    workload_delta=int(item.get("workload_delta", 0)),
                    availability_overrides=item.get("availability_overrides", {}),
                    weights=parse_assignment_weights(item.get("weights")),
                    strict_territory=bool(item.get("strict_territory", True)),
                    include_already_assigned=bool(
                        item.get("include_already_assigned", False)
                    ),
                )
                for idx, item in enumerate(scenarios_payload)
            ]

        return self.simulator.compare_scenarios(
            self.lead_manager.get_all_leads(),
            self.representative_manager.get_all_representatives(),
            scenarios=scenarios,
        )
