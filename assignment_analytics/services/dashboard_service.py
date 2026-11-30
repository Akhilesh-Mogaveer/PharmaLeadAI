"""Unified dashboard data service backed by managers and optional SQLite DatabaseStore."""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Sequence

from ..analytics.opportunity_analytics import OpportunityAnalytics
from ..assignment.assignment_engine import AssignmentEngine, AssignmentWeights
from ..conflict_detection.conflict_detector import ConflictDetector
from ..integration.adapters import (
    adapt_activity_payload,
    adapt_lead_payload,
    adapt_opportunity_payload,
    adapt_representative_payload,
    adapt_task_payload,
    to_frontend_lead,
    to_frontend_representative,
)
from ..leads.lead import Lead
from ..leads.lead_manager import LeadManager
from ..optimization.ortools_optimizer import AssignmentOptimizer
from ..persistence.database import DatabaseStore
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
    """Facade coordinating DB-backed or in-memory CRM entities, assignment, risk, analytics, and simulation."""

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
        db_path: Optional[str] = None,
        db_store: Optional[DatabaseStore] = None,
    ) -> None:
        self.db_store: Optional[DatabaseStore] = db_store or (
            DatabaseStore(db_path) if db_path else None
        )
        self.lead_manager = lead_manager or LeadManager()
        self.representative_manager = representative_manager or RepresentativeManager()
        self.assignment_engine = assignment_engine or AssignmentEngine()
        self.conflict_detector = conflict_detector or ConflictDetector()
        self.optimizer = optimizer or AssignmentOptimizer(
            assignment_engine=self.assignment_engine
        )
        self.analytics = analytics or OpportunityAnalytics(
            assignment_engine=self.assignment_engine
        )
        self.simulator = simulator or ScenarioSimulator()

        self._opportunities: Dict[str, Dict[str, Any]] = {}
        self._tasks: Dict[str, Dict[str, Any]] = {}
        self._activities: List[Dict[str, Any]] = []
        self._assignment_logs: List[Dict[str, Any]] = []

        if self.db_store is not None:
            self._hydrate_from_db()

        if opportunities:
            self.set_opportunities(opportunities)

    def _hydrate_from_db(self) -> None:
        """Load persisted records from SQLite into active managers when initialized."""
        assert self.db_store is not None
        for rep in self.db_store.load_representatives():
            if self.representative_manager.get_representative(rep.representative_id) is None:
                self.representative_manager.add_representative(rep)
        for lead in self.db_store.load_leads():
            if self.lead_manager.get_lead(lead.lead_id) is None:
                self.lead_manager.add_lead(lead)
        for opp in self.db_store.load_opportunities():
            self._opportunities[opp["opportunity_id"]] = opp
        for task in self.db_store.load_tasks():
            self._tasks[task["task_id"]] = task
        self._activities = self.db_store.load_activity_events()
        self._assignment_logs = self.db_store.load_assignment_logs()

    def _current_leads(self) -> List[Lead]:
        if self.db_store is not None:
            return self.db_store.load_leads()
        return self.lead_manager.get_all_leads()

    def _current_reps(self) -> List[Representative]:
        if self.db_store is not None:
            return self.db_store.load_representatives()
        return self.representative_manager.get_all_representatives()

    def _current_opportunities(self) -> List[Dict[str, Any]]:
        if self.db_store is not None:
            return self.db_store.load_opportunities()
        return list(self._opportunities.values())

    def _current_tasks(self) -> List[Dict[str, Any]]:
        if self.db_store is not None:
            return self.db_store.load_tasks()
        return list(self._tasks.values())

    def _current_activities(self) -> List[Dict[str, Any]]:
        if self.db_store is not None:
            return self.db_store.load_activity_events()
        return list(self._activities)

    def _sync_db_lead(self, lead: Lead) -> None:
        if self.db_store is not None:
            self.db_store.save_lead(lead)

    def _sync_db_rep(self, rep: Representative) -> None:
        if self.db_store is not None:
            self.db_store.save_representative(rep)

    def _record_assignment_log(
        self,
        lead: Lead,
        recommended_rep_id: Optional[str],
        recommended_rep_name: str,
        final_rep_id: Optional[str],
        final_rep_name: str,
        action_type: str,
        reason: str,
        actor: str,
        match_score: Optional[float] = None,
    ) -> Dict[str, Any]:
        log_entry = {
            "id": f"ASN-{len(self._assignment_logs) + 101}",
            "leadId": lead.lead_id,
            "lead_id": lead.lead_id,
            "organizationName": lead.customer_name,
            "recommended_rep_id": recommended_rep_id,
            "recommendedRepName": recommended_rep_name,
            "final_rep_id": final_rep_id,
            "finalRepName": final_rep_name,
            "actionType": action_type,
            "reason": reason,
            "actor": actor,
            "match_score": match_score,
            "timestamp": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M"),
        }
        self._assignment_logs.insert(0, log_entry)
        if self.db_store is not None:
            self.db_store.save_assignment_log(log_entry)
        return log_entry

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
        if self.db_store is not None:
            self._hydrate_from_db()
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
        self._sync_db_lead(lead)
        return to_frontend_lead(lead)

    def get_lead(self, lead_id: str) -> Dict[str, Any]:
        if self.db_store is not None:
            self._hydrate_from_db()
        lead = self.lead_manager.get_lead(lead_id)
        if lead is None:
            raise KeyError(f"Lead '{lead_id}' not found.")
        return to_frontend_lead(lead)

    def update_lead(self, lead_id: str, updates: Dict[str, Any]) -> Dict[str, Any]:
        lead = self.lead_manager.update_lead(lead_id, **updates)
        self._sync_db_lead(lead)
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
        self._sync_db_rep(rep)
        return self._serialize_rep(rep)

    def list_representatives(self, only_available: bool = False) -> Dict[str, Any]:
        if self.db_store is not None:
            self._hydrate_from_db()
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
        if self.db_store is not None:
            self._hydrate_from_db()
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
        self._sync_db_rep(rep)
        return self._serialize_rep(rep)

    # ------------------------------------------------------------------
    # Opportunity, Task & Activity Endpoints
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
        if self.db_store is not None:
            self.db_store.save_opportunity(opp)
        return dict(opp)

    def list_opportunities(self) -> Dict[str, Any]:
        items = self._current_opportunities()
        return {"count": len(items), "items": items}

    def add_task(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        task = adapt_task_payload(payload)
        task_id = task["task_id"]
        if task_id in self._tasks:
            raise ValueError(f"Duplicate task ID '{task_id}' already exists.")
        self._tasks[task_id] = task
        if self.db_store is not None:
            self.db_store.save_task(task)
        return dict(task)

    def update_task(self, task_id: str, updates: Dict[str, Any]) -> Dict[str, Any]:
        existing = self._tasks.get(task_id)
        if existing is None:
            raise KeyError(f"Task '{task_id}' not found.")
        merged = {**existing, **updates, "task_id": task_id, "id": task_id}
        validated = adapt_task_payload(merged)
        self._tasks[task_id] = validated
        if self.db_store is not None:
            self.db_store.save_task(validated)
        return dict(validated)

    def list_tasks(self) -> Dict[str, Any]:
        items = self._current_tasks()
        return {"count": len(items), "items": items}

    def add_activity(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        event = adapt_activity_payload(payload)
        self._activities.insert(0, event)
        if self.db_store is not None:
            self.db_store.save_activity_event(event)
        return dict(event)

    def list_activities(self) -> Dict[str, Any]:
        items = self._current_activities()
        return {"count": len(items), "items": items}

    # ------------------------------------------------------------------
    # Assignment, Eligibility Validation & Manager Approval Endpoints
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
        actor: str = "Sales Manager",
        allow_override: bool = False,
        override_reason: Optional[str] = None,
    ) -> Dict[str, Any]:
        lead = self.lead_manager.get_lead(lead_id)
        if lead is None:
            raise KeyError(f"Lead '{lead_id}' not found.")
        if lead.is_assigned():
            raise ValueError(
                f"Lead '{lead_id}' is already assigned to '{lead.assigned_rep_id}'."
            )

        reps = self.representative_manager.get_all_representatives()
        parsed_weights = parse_assignment_weights(weights)
        top_candidate = self.assignment_engine.select_best_representative(
            lead, reps, weights=parsed_weights
        )

        if auto_select or not representative_id:
            decision = self.assignment_engine.assign_lead(
                lead, reps, commit=True, weights=parsed_weights
            )
            if decision.assigned and decision.selected_rep_id:
                selected_rep = self.representative_manager.get_representative(
                    decision.selected_rep_id
                )
                self._sync_db_lead(lead)
                if selected_rep is not None:
                    self._sync_db_rep(selected_rep)
                self._record_assignment_log(
                    lead=lead,
                    recommended_rep_id=top_candidate.representative_id
                    if top_candidate
                    else None,
                    recommended_rep_name=top_candidate.representative_name
                    if top_candidate
                    else "None",
                    final_rep_id=decision.selected_rep_id,
                    final_rep_name=decision.selected_rep_name or decision.selected_rep_id,
                    action_type="Approved Recommendation",
                    reason=decision.explanation,
                    actor=actor,
                    match_score=decision.match_score,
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
            lead, rep, weights=parsed_weights
        )
        if not ev.eligible and not allow_override:
            raise ValueError(
                f"Representative '{representative_id}' failed eligibility constraints: "
                + "; ".join(ev.constraint_failures)
                + ". Pass allow_override=True with an override_reason for manager override."
            )
        if allow_override and (not override_reason or not str(override_reason).strip()):
            raise ValueError("override_reason is required when allow_override=True.")

        lead.assign_to(rep.representative_id)
        rep.active_workload += 1
        self._sync_db_lead(lead)
        self._sync_db_rep(rep)

        action_type = (
            "Human Override"
            if (allow_override or (top_candidate and top_candidate.representative_id != rep.representative_id))
            else "Approved Recommendation"
        )
        reason_text = (
            str(override_reason).strip()
            if override_reason
            else (
                f"Manager approved {rep.name} ({rep.representative_id}) with match score {ev.total_score}/100."
            )
        )
        log_entry = self._record_assignment_log(
            lead=lead,
            recommended_rep_id=top_candidate.representative_id if top_candidate else None,
            recommended_rep_name=top_candidate.representative_name
            if top_candidate
            else "None",
            final_rep_id=rep.representative_id,
            final_rep_name=rep.name,
            action_type=action_type,
            reason=reason_text,
            actor=actor,
            match_score=ev.total_score,
        )

        return {
            "lead_id": lead.lead_id,
            "assigned": True,
            "status": "assigned",
            "action_type": action_type,
            "eligibility_verified": ev.eligible,
            "constraint_warnings": ev.constraint_failures,
            "selected_rep_id": rep.representative_id,
            "selected_rep_name": rep.name,
            "match_score": ev.total_score,
            "breakdown": ev.breakdown,
            "reasons": ev.reasons,
            "decision_log": log_entry,
            "explanation": (
                f"{action_type} of {lead.lead_id} to {rep.name} "
                f"({rep.representative_id}) with match score {ev.total_score}/100."
            ),
        }

    def escalate_assignment(
        self, lead_id: str, reason: str, actor: str = "Sales Manager"
    ) -> Dict[str, Any]:
        lead = self.lead_manager.get_lead(lead_id)
        if lead is None:
            raise KeyError(f"Lead '{lead_id}' not found.")
        if not reason or not reason.strip():
            raise ValueError("Escalation reason is required.")
        if not lead.is_assigned():
            lead.update(assignment_status="Escalated")
            self._sync_db_lead(lead)
        return self._record_assignment_log(
            lead=lead,
            recommended_rep_id=None,
            recommended_rep_name="Territory Escalation",
            final_rep_id=None,
            final_rep_name="Regional Manager Queue",
            action_type="Escalated to Manager Queue",
            reason=reason.strip(),
            actor=actor,
        )

    def reject_recommendation(
        self,
        lead_id: str,
        recommended_rep_name: str,
        reason: str,
        actor: str = "Sales Manager",
    ) -> Dict[str, Any]:
        lead = self.lead_manager.get_lead(lead_id)
        if lead is None:
            raise KeyError(f"Lead '{lead_id}' not found.")
        if not reason or not reason.strip():
            raise ValueError("Rejection reason is required.")
        return self._record_assignment_log(
            lead=lead,
            recommended_rep_id=None,
            recommended_rep_name=recommended_rep_name or "Recommended Rep",
            final_rep_id=None,
            final_rep_name="Unassigned (Rejected)",
            action_type="Rejected",
            reason=reason.strip(),
            actor=actor,
        )

    def list_assignment_logs(self) -> Dict[str, Any]:
        items = (
            self.db_store.load_assignment_logs()
            if self.db_store is not None
            else list(self._assignment_logs)
        )
        return {"count": len(items), "items": items}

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
        result = self.assignment_engine.assign_batch(
            target_leads,
            reps,
            commit=commit,
            weights=parse_assignment_weights(weights),
        )
        if commit and self.db_store is not None:
            for lead in target_leads:
                self._sync_db_lead(lead)
            for rep in reps:
                self._sync_db_rep(rep)
        return result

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
        result = self.optimizer.optimize_assignments(
            target_leads,
            reps,
            commit=commit,
            force_fallback=force_fallback,
            weights=parsed_weights,
        )
        if commit and self.db_store is not None:
            for lead in target_leads:
                self._sync_db_lead(lead)
            for rep in reps:
                self._sync_db_rep(rep)
        return result

    def get_conflict_report(
        self, proposed_assignments: Optional[Sequence[Dict[str, str]]] = None
    ) -> Dict[str, Any]:
        leads = self._current_leads()
        reps = self._current_reps()
        return self.conflict_detector.detect_conflicts(
            leads, reps, proposed_assignments=proposed_assignments
        )

    # ------------------------------------------------------------------
    # Analytics & Risk Endpoints (GET /api/analytics/overview & /risk)
    # ------------------------------------------------------------------
    def get_opportunity_risk_report(
        self, reference_date: Optional[str] = None
    ) -> Dict[str, Any]:
        opportunities = self._current_opportunities()
        tasks = self._current_tasks()
        activities = self._current_activities()
        return self.analytics.risk_analyzer.analyze(
            opportunities,
            follow_up_tasks=tasks,
            activity_events=activities,
            reference_date=reference_date,
        )

    def get_analytics_overview(
        self, reference_date: Optional[str] = None
    ) -> Dict[str, Any]:
        leads = self._current_leads()
        reps = self._current_reps()
        opportunities = self._current_opportunities()
        tasks = self._current_tasks()
        activities = self._current_activities()
        decisions = [
            d.to_dict() for d in self.assignment_engine.assignment_history if d.assigned
        ]
        report = self.analytics.generate_report(
            leads,
            reps,
            assignment_decisions=decisions or None,
            opportunities=opportunities or None,
            follow_up_tasks=tasks or None,
            activity_events=activities or None,
            reference_date=reference_date,
        )
        report["conflicts"] = self.conflict_detector.detect_conflicts(leads, reps)
        report["data_source"] = (
            "sqlite_database" if self.db_store is not None else "in_memory_managers"
        )

        # Frontend-compatible analytics structures derived strictly from actual records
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
            "openPipelineLakhs": opp_pipe["open_pipeline_value"],
            "wonRevenueLakhs": opp_pipe["won_value"],
            "totalOpportunities": opp_pipe["total_opportunities"],
            "meanQualificationScore": mean_qual_score,
            "stalledOpportunitiesCount": opp_pipe["stalled_count"],
            "highRiskOpportunitiesCount": report["opportunity_risk_analysis"][
                "high_or_critical_count"
            ],
        }

        qualified_count = report["lead_funnel"]["qualified_count"]
        report["funnelMetrics"] = [
            {"stage": "Captured Leads", "count": len(leads), "fill": "#1E3A6A"},
            {"stage": "Qualified (≥65)", "count": qualified_count, "fill": "#0D9488"},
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
            {"stage": "Closed Won", "count": opp_pipe["won_count"], "fill": "#059669"},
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
                lead.customer_type,
                {"entity": lead.customer_type, "leads": 0, "progressed": 0},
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
                "activePipelineValue": item["active_pipeline_value"],
                "wonDealsCount": item["won_deals_count"],
                "overdueTasksCount": item["overdue_tasks_count"],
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
            self._current_leads(),
            self._current_reps(),
            scenario,
        )

    def compare_current_vs_proposed(self, payload: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        body = payload or {}
        return self.simulator.compare_current_vs_proposed(
            self._current_leads(),
            self._current_reps(),
            strategy=body.get("strategy", "optimized"),
            reallocate_all=bool(body.get("reallocate_all", True)),
            capacity_overrides=body.get("capacity_overrides"),
            workload_overrides=body.get("workload_overrides"),
            availability_overrides=body.get("availability_overrides"),
            strict_territory=bool(body.get("strict_territory", True)),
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
            self._current_leads(),
            self._current_reps(),
            scenarios=scenarios,
        )
