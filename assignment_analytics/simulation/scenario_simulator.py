"""Non-mutating scenario simulation comparing current vs proposed lead allocation."""

import copy
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Sequence

from ..assignment.assignment_engine import AssignmentEngine, AssignmentWeights
from ..conflict_detection.conflict_detector import ConflictDetector, compute_fairness_metrics
from ..leads.lead import Lead
from ..optimization.ortools_optimizer import AssignmentOptimizer
from ..representatives.representative import Representative


@dataclass
class SimulationScenario:
    """Configuration for a what-if assignment simulation."""

    name: str
    strategy: str = "optimized"  # "greedy", "optimized", "balanced_capacity"
    capacity_overrides: Dict[str, int] = field(default_factory=dict)
    capacity_delta: int = 0
    workload_overrides: Dict[str, int] = field(default_factory=dict)
    workload_delta: int = 0
    availability_overrides: Dict[str, bool] = field(default_factory=dict)
    weights: Optional[AssignmentWeights] = None
    strict_territory: bool = True
    include_already_assigned: bool = False


class ScenarioSimulator:
    """Simulates assignment strategies and compares current vs proposed allocations without mutating originals."""

    SUPPORTED_STRATEGIES = {"greedy", "optimized", "balanced_capacity"}

    @staticmethod
    def _score_allocation_snapshot(
        leads: Sequence[Lead],
        representatives: Sequence[Representative],
        engine: AssignmentEngine,
    ) -> Dict[str, Any]:
        """Compute allocation counts, scores, and fairness for a given (leads, reps) snapshot."""
        rep_map = {rep.representative_id: rep for rep in representatives}
        lead_assignments: Dict[str, Optional[str]] = {}
        scores: List[float] = []
        for lead in leads:
            lead_assignments[lead.lead_id] = lead.assigned_rep_id
            if lead.assigned_rep_id and lead.assigned_rep_id in rep_map:
                ev = engine.evaluate_candidate(lead, rep_map[lead.assigned_rep_id])
                scores.append(ev.total_score)

        assigned_count = sum(1 for lead in leads if lead.is_assigned())
        unassigned_count = len(leads) - assigned_count
        total_score = round(sum(scores), 2)
        avg_score = round(total_score / len(scores), 2) if scores else 0.0
        fairness = compute_fairness_metrics(representatives)
        return {
            "assigned_count": assigned_count,
            "unassigned_count": unassigned_count,
            "total_matching_score": total_score,
            "average_matching_score": avg_score,
            "jain_fairness_index": fairness["jain_fairness_index"],
            "utilization_spread_pct": fairness["utilization_spread_pct"],
            "lead_assignments": lead_assignments,
        }

    def run_scenario(
        self,
        leads: Sequence[Lead],
        representatives: Sequence[Representative],
        scenario: SimulationScenario,
    ) -> Dict[str, Any]:
        """Run one what-if scenario on deep copies of leads and representatives."""
        if scenario.strategy not in self.SUPPORTED_STRATEGIES:
            raise ValueError(
                f"Unsupported strategy '{scenario.strategy}'. "
                f"Choose from: {', '.join(sorted(self.SUPPORTED_STRATEGIES))}."
            )

        weights = scenario.weights
        if scenario.strategy == "balanced_capacity" and weights is None:
            weights = AssignmentWeights(
                territory=20.0,
                product_specialization=20.0,
                customer_expertise=10.0,
                capacity=35.0,
                previous_relationship=10.0,
                performance=5.0,
            )

        engine = AssignmentEngine(
            weights=weights, strict_territory=scenario.strict_territory
        )
        current_snapshot = self._score_allocation_snapshot(leads, representatives, engine)

        # Deep-copy all domain objects so original project state is never mutated.
        sim_leads = copy.deepcopy(list(leads))
        sim_reps = copy.deepcopy(list(representatives))

        if scenario.include_already_assigned:
            for lead in sim_leads:
                lead.unassign()
            for rep in sim_reps:
                rep.active_workload = 0

        # Apply availability, capacity, and workload overrides with strict validation
        for rep in sim_reps:
            if rep.representative_id in scenario.availability_overrides:
                avail = scenario.availability_overrides[rep.representative_id]
                if not isinstance(avail, bool):
                    raise ValueError(
                        f"Simulated availability for '{rep.representative_id}' must be a boolean."
                    )
                rep.availability = avail

            new_cap = rep.maximum_capacity + scenario.capacity_delta
            if rep.representative_id in scenario.capacity_overrides:
                override_cap = scenario.capacity_overrides[rep.representative_id]
                if isinstance(override_cap, bool) or not isinstance(override_cap, int):
                    raise ValueError(
                        f"Simulated maximum_capacity for '{rep.representative_id}' must be an integer."
                    )
                new_cap = override_cap
            if new_cap <= 0:
                raise ValueError(
                    f"Simulated maximum_capacity for '{rep.representative_id}' must be positive."
                )

            new_workload = rep.active_workload + scenario.workload_delta
            if rep.representative_id in scenario.workload_overrides:
                override_wl = scenario.workload_overrides[rep.representative_id]
                if isinstance(override_wl, bool) or not isinstance(override_wl, int):
                    raise ValueError(
                        f"Simulated active_workload for '{rep.representative_id}' must be an integer."
                    )
                new_workload = override_wl
            if new_workload < 0:
                raise ValueError(
                    f"Simulated active_workload for '{rep.representative_id}' cannot be negative."
                )
            if new_workload > new_cap:
                raise ValueError(
                    f"Simulated active_workload ({new_workload}) for '{rep.representative_id}' "
                    f"cannot exceed simulated maximum_capacity ({new_cap})."
                )

            rep.maximum_capacity = new_cap
            rep.active_workload = new_workload

        baseline_fairness = compute_fairness_metrics(sim_reps)
        before_by_rep = {
            item["representative_id"]: item
            for item in baseline_fairness["rep_utilizations"]
        }

        if scenario.strategy == "greedy":
            batch_result = engine.assign_batch(sim_leads, sim_reps, commit=True)
            assignments = [
                {
                    "lead_id": item["lead_id"],
                    "representative_id": item["selected_rep_id"],
                    "representative_name": item["selected_rep_name"],
                    "match_score": item["match_score"],
                    "explanation": item["explanation"],
                }
                for item in batch_result["assignments"]
            ]
            unassigned = [
                {
                    "lead_id": item["lead_id"],
                    "reason": item["explanation"],
                }
                for item in batch_result["unassigned"]
            ]
            solver_used = batch_result["strategy"]
        else:
            optimizer = AssignmentOptimizer(assignment_engine=engine, weights=weights)
            opt_result = optimizer.optimize_assignments(sim_leads, sim_reps, commit=True)
            assignments = opt_result["assignments"]
            unassigned = opt_result["unassigned"]
            solver_used = opt_result["solver_used"]

        post_fairness = compute_fairness_metrics(sim_reps)
        proposed_snapshot = self._score_allocation_snapshot(sim_leads, sim_reps, engine)
        conflict_report = ConflictDetector().detect_conflicts(sim_leads, sim_reps)

        rep_workload_changes: List[Dict[str, Any]] = []
        for after_item in post_fairness["rep_utilizations"]:
            rep_id = after_item["representative_id"]
            before_item = before_by_rep[rep_id]
            rep_workload_changes.append(
                {
                    "representative_id": rep_id,
                    "name": after_item["name"],
                    "before_workload": before_item["projected_workload"],
                    "after_workload": after_item["projected_workload"],
                    "workload_delta": after_item["projected_workload"]
                    - before_item["projected_workload"],
                    "maximum_capacity": after_item["maximum_capacity"],
                    "before_utilization_pct": before_item["utilization_pct"],
                    "after_utilization_pct": after_item["utilization_pct"],
                }
            )

        lead_allocation_changes: List[Dict[str, Any]] = []
        for orig_lead, sim_lead in zip(leads, sim_leads):
            cur_rep = orig_lead.assigned_rep_id
            prop_rep = sim_lead.assigned_rep_id
            if cur_rep == prop_rep:
                change_type = "unchanged"
            elif cur_rep is None and prop_rep is not None:
                change_type = "newly_assigned"
            elif cur_rep is not None and prop_rep is None:
                change_type = "unassigned"
            else:
                change_type = "reassigned"
            lead_allocation_changes.append(
                {
                    "lead_id": orig_lead.lead_id,
                    "customer_name": orig_lead.customer_name,
                    "current_rep_id": cur_rep,
                    "proposed_rep_id": prop_rep,
                    "change_type": change_type,
                }
            )

        scores = [
            float(item["match_score"])
            for item in assignments
            if item.get("match_score") is not None
        ]
        total_score = round(sum(scores), 2)
        avg_score = round(total_score / len(scores), 2) if scores else 0.0

        return {
            "scenario_name": scenario.name,
            "strategy": scenario.strategy,
            "solver_used": solver_used,
            "configuration": {
                "capacity_overrides": dict(scenario.capacity_overrides),
                "capacity_delta": scenario.capacity_delta,
                "workload_overrides": dict(scenario.workload_overrides),
                "workload_delta": scenario.workload_delta,
                "availability_overrides": dict(scenario.availability_overrides),
                "strict_territory": scenario.strict_territory,
                "include_already_assigned": scenario.include_already_assigned,
            },
            "summary": {
                "total_leads": len(sim_leads),
                "assigned_leads_count": len(assignments),
                "unassigned_leads_count": len(unassigned),
                "total_matching_score": total_score,
                "average_matching_score": avg_score,
            },
            "allocation_comparison": {
                "current_allocation": current_snapshot,
                "proposed_allocation": proposed_snapshot,
                "deltas": {
                    "assigned_delta": proposed_snapshot["assigned_count"]
                    - current_snapshot["assigned_count"],
                    "unassigned_delta": proposed_snapshot["unassigned_count"]
                    - current_snapshot["unassigned_count"],
                    "total_score_delta": round(
                        proposed_snapshot["total_matching_score"]
                        - current_snapshot["total_matching_score"],
                        2,
                    ),
                    "average_score_delta": round(
                        proposed_snapshot["average_matching_score"]
                        - current_snapshot["average_matching_score"],
                        2,
                    ),
                    "jain_fairness_delta": round(
                        proposed_snapshot["jain_fairness_index"]
                        - current_snapshot["jain_fairness_index"],
                        4,
                    ),
                    "utilization_spread_delta": round(
                        proposed_snapshot["utilization_spread_pct"]
                        - current_snapshot["utilization_spread_pct"],
                        2,
                    ),
                },
                "lead_allocation_changes": lead_allocation_changes,
            },
            "fairness_comparison": {
                "before": {
                    "utilization_spread_pct": baseline_fairness["utilization_spread_pct"],
                    "std_dev_utilization_pct": baseline_fairness["std_dev_utilization_pct"],
                    "jain_fairness_index": baseline_fairness["jain_fairness_index"],
                },
                "after": {
                    "utilization_spread_pct": post_fairness["utilization_spread_pct"],
                    "std_dev_utilization_pct": post_fairness["std_dev_utilization_pct"],
                    "jain_fairness_index": post_fairness["jain_fairness_index"],
                },
                "rep_utilizations": post_fairness["rep_utilizations"],
                "rep_workload_changes": rep_workload_changes,
            },
            "assigned_leads": assignments,
            "unassigned_leads": unassigned,
            "conflicts_detected": conflict_report["total_conflicts"],
        }

    def compare_current_vs_proposed(
        self,
        leads: Sequence[Lead],
        representatives: Sequence[Representative],
        strategy: str = "optimized",
        reallocate_all: bool = True,
        capacity_overrides: Optional[Dict[str, int]] = None,
        workload_overrides: Optional[Dict[str, int]] = None,
        availability_overrides: Optional[Dict[str, bool]] = None,
        strict_territory: bool = True,
    ) -> Dict[str, Any]:
        """Directly compare current lead allocation against a proposed simulated allocation."""
        scenario = SimulationScenario(
            name=f"Current vs Proposed ({strategy})",
            strategy=strategy,
            capacity_overrides=capacity_overrides or {},
            workload_overrides=workload_overrides or {},
            availability_overrides=availability_overrides or {},
            strict_territory=strict_territory,
            include_already_assigned=reallocate_all,
        )
        return self.run_scenario(leads, representatives, scenario)

    def compare_scenarios(
        self,
        leads: Sequence[Lead],
        representatives: Sequence[Representative],
        scenarios: Optional[Sequence[SimulationScenario]] = None,
    ) -> Dict[str, Any]:
        """Run and compare multiple scenarios side by side without modifying inputs."""
        scenarios_to_run = (
            list(scenarios)
            if scenarios is not None
            else [
                SimulationScenario(name="Greedy Priority Baseline", strategy="greedy"),
                SimulationScenario(name="Global Optimized Assignment", strategy="optimized"),
                SimulationScenario(
                    name="Balanced Capacity Strategy", strategy="balanced_capacity"
                ),
            ]
        )
        if not scenarios_to_run:
            raise ValueError("At least one SimulationScenario is required.")

        results = [
            self.run_scenario(leads, representatives, scenario)
            for scenario in scenarios_to_run
        ]

        best_by_score = max(
            results,
            key=lambda r: (
                r["summary"]["assigned_leads_count"],
                r["summary"]["total_matching_score"],
            ),
        )
        best_by_fairness = max(
            results,
            key=lambda r: (
                r["fairness_comparison"]["after"]["jain_fairness_index"],
                -r["fairness_comparison"]["after"]["utilization_spread_pct"],
            ),
        )

        return {
            "scenarios_compared": len(results),
            "recommended_by_score": best_by_score["scenario_name"],
            "recommended_by_fairness": best_by_fairness["scenario_name"],
            "comparison_table": [
                {
                    "scenario_name": r["scenario_name"],
                    "strategy": r["strategy"],
                    "assigned_leads": r["summary"]["assigned_leads_count"],
                    "unassigned_leads": r["summary"]["unassigned_leads_count"],
                    "total_matching_score": r["summary"]["total_matching_score"],
                    "average_matching_score": r["summary"]["average_matching_score"],
                    "jain_fairness_index": r["fairness_comparison"]["after"][
                        "jain_fairness_index"
                    ],
                    "utilization_spread_pct": r["fairness_comparison"]["after"][
                        "utilization_spread_pct"
                    ],
                    "score_delta_vs_current": r["allocation_comparison"]["deltas"][
                        "total_score_delta"
                    ],
                }
                for r in results
            ],
            "results": results,
        }
