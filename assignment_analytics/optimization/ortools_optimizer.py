"""Global multi-lead assignment optimization using Google OR-Tools with pure-Python fallback."""

from collections import deque
from typing import Any, Dict, List, Optional, Sequence, Tuple

from ..assignment.assignment_engine import (
    PRIORITY_RANK,
    AssignmentEngine,
    AssignmentWeights,
    CandidateEvaluation,
)
from ..leads.lead import Lead
from ..representatives.representative import Representative

try:
    from ortools.sat.python import cp_model as _ortools_cp_model

    ORTOOLS_AVAILABLE = True
except ImportError:  # pragma: no cover - exercised when ortools is absent
    _ortools_cp_model = None
    ORTOOLS_AVAILABLE = False


class _MinCostMaxFlow:
    """Pure-Python successive shortest augmenting path solver for bipartite matching."""

    def __init__(self, node_count: int) -> None:
        self.n = node_count
        self.adj: List[List[List[int]]] = [[] for _ in range(node_count)]

    def add_edge(self, u: int, v: int, capacity: int, cost: int) -> int:
        """Add directed edge u -> v with capacity and cost; returns forward edge index."""
        fwd_idx = len(self.adj[u])
        rev_idx = len(self.adj[v])
        # [to, capacity, cost, reverse_edge_index]
        self.adj[u].append([v, capacity, cost, rev_idx])
        self.adj[v].append([u, 0, -cost, fwd_idx])
        return fwd_idx

    def solve(self, source: int, sink: int) -> Tuple[int, int]:
        """Push augmenting paths while path cost < 0 (maximizing total positive score)."""
        total_flow = 0
        total_cost = 0
        inf = 10**18

        while True:
            dist = [inf] * self.n
            parent_node = [-1] * self.n
            parent_edge = [-1] * self.n
            in_queue = [False] * self.n

            dist[source] = 0
            queue = deque([source])
            in_queue[source] = True

            while queue:
                u = queue.popleft()
                in_queue[u] = False
                for idx, edge in enumerate(self.adj[u]):
                    v, cap, cost, _ = edge
                    if cap > 0 and dist[u] + cost < dist[v]:
                        dist[v] = dist[u] + cost
                        parent_node[v] = u
                        parent_edge[v] = idx
                        if not in_queue[v]:
                            queue.append(v)
                            in_queue[v] = True

            # Stop if sink unreachable or no improving negative-cost path exists
            if parent_node[sink] == -1 or dist[sink] >= 0:
                break

            flow = inf
            cur = sink
            while cur != source:
                p = parent_node[cur]
                e_idx = parent_edge[cur]
                flow = min(flow, self.adj[p][e_idx][1])
                cur = p

            cur = sink
            while cur != source:
                p = parent_node[cur]
                e_idx = parent_edge[cur]
                rev_idx = self.adj[p][e_idx][3]
                self.adj[p][e_idx][1] -= flow
                self.adj[cur][rev_idx][1] += flow
                cur = p

            total_flow += flow
            total_cost += flow * dist[sink]

        return total_flow, total_cost


class AssignmentOptimizer:
    """Optimizes multi-lead assignments globally to maximize total matching score."""

    def __init__(
        self,
        assignment_engine: Optional[AssignmentEngine] = None,
        weights: Optional[AssignmentWeights] = None,
    ) -> None:
        self.engine = assignment_engine or AssignmentEngine(weights=weights)
        self.weights = weights or self.engine.weights

    @staticmethod
    def is_ortools_available() -> bool:
        """Return True if Google OR-Tools CP-SAT is importable in the environment."""
        return ORTOOLS_AVAILABLE

    def optimize_assignments(
        self,
        leads: Sequence[Lead],
        representatives: Sequence[Representative],
        commit: bool = False,
        force_fallback: bool = False,
        weights: Optional[AssignmentWeights] = None,
        prioritize_high_priority: bool = True,
    ) -> Dict[str, Any]:
        """Compute globally optimal multi-lead assignment respecting capacity and availability."""
        active_weights = weights or self.weights

        seen_lead_ids = set()
        eligible_leads: List[Lead] = []
        skipped_duplicates: List[Dict[str, Any]] = []

        for lead in leads:
            if lead.lead_id in seen_lead_ids:
                skipped_duplicates.append(
                    {
                        "lead_id": lead.lead_id,
                        "reason": "Duplicate lead_id in input list.",
                    }
                )
                continue
            seen_lead_ids.add(lead.lead_id)

            if lead.is_assigned():
                skipped_duplicates.append(
                    {
                        "lead_id": lead.lead_id,
                        "assigned_rep_id": lead.assigned_rep_id,
                        "reason": f"Already assigned to '{lead.assigned_rep_id}'.",
                    }
                )
                continue
            eligible_leads.append(lead)

        available_reps = [
            rep for rep in representatives if rep.availability and rep.get_remaining_capacity() > 0
        ]

        # Precompute CandidateEvaluation matrix for all unassigned leads and all reps
        evaluations_by_lead: Dict[str, Dict[str, CandidateEvaluation]] = {}
        for lead in eligible_leads:
            evaluations_by_lead[lead.lead_id] = {
                rep.representative_id: self.engine.evaluate_candidate(
                    lead, rep, weights=active_weights
                )
                for rep in representatives
            }

        use_ortools = ORTOOLS_AVAILABLE and not force_fallback
        if not eligible_leads or not available_reps:
            chosen_pairs: List[Tuple[int, int]] = []
            solver_used = "ortools_cp_sat" if use_ortools else "fallback_max_weight_bipartite"
        elif use_ortools:
            chosen_pairs = self._solve_with_ortools(
                eligible_leads, available_reps, evaluations_by_lead, prioritize_high_priority
            )
            solver_used = "ortools_cp_sat"
        else:
            chosen_pairs = self._solve_with_fallback(
                eligible_leads, available_reps, evaluations_by_lead, prioritize_high_priority
            )
            solver_used = "fallback_max_weight_bipartite"

        assigned_indices = set()
        assignments: List[Dict[str, Any]] = []
        total_matching_score = 0.0

        for lead_idx, rep_idx in chosen_pairs:
            lead = eligible_leads[lead_idx]
            rep = available_reps[rep_idx]
            ev = evaluations_by_lead[lead.lead_id][rep.representative_id]
            assigned_indices.add(lead_idx)
            total_matching_score += ev.total_score

            if commit:
                lead.assign_to(rep.representative_id)
                rep.active_workload += 1

            assignments.append(
                {
                    "lead_id": lead.lead_id,
                    "customer_name": lead.customer_name,
                    "priority": lead.priority,
                    "representative_id": rep.representative_id,
                    "representative_name": rep.name,
                    "territory": rep.territory,
                    "match_score": ev.total_score,
                    "breakdown": ev.breakdown,
                    "reasons": ev.reasons,
                    "explanation": (
                        f"Optimized match ({solver_used}): {lead.lead_id} -> {rep.name} "
                        f"({rep.representative_id}) with score {ev.total_score}/100."
                    ),
                }
            )

        unassigned: List[Dict[str, Any]] = []
        for lead_idx, lead in enumerate(eligible_leads):
            if lead_idx in assigned_indices:
                continue
            lead_evals = list(evaluations_by_lead[lead.lead_id].values())
            eligible_candidates = [ev for ev in lead_evals if ev.eligible]
            if not lead_evals:
                reason = "No representatives registered."
            elif not eligible_candidates:
                reasons_list = [
                    f"{ev.representative_name}: {', '.join(ev.constraint_failures)}"
                    for ev in lead_evals[:3]
                    if ev.constraint_failures
                ]
                reason = "No eligible representative (" + "; ".join(reasons_list) + ")."
            else:
                reason = "All eligible representatives reached capacity for higher-scoring leads."

            unassigned.append(
                {
                    "lead_id": lead.lead_id,
                    "customer_name": lead.customer_name,
                    "territory": lead.territory,
                    "product": lead.product,
                    "priority": lead.priority,
                    "reason": reason,
                }
            )

        if not eligible_leads:
            optimization_status = (
                "SKIPPED_ALL_ALREADY_ASSIGNED" if skipped_duplicates else "NO_CANDIDATE_LEADS"
            )
            explanation = "No unassigned candidate leads available for optimization."
        elif not available_reps or not assignments:
            optimization_status = "INFEASIBLE_NO_ELIGIBLE_ASSIGNMENT"
            explanation = (
                "No feasible lead-to-representative assignments found due to availability, "
                "capacity, or territory constraints."
            )
        elif unassigned:
            optimization_status = "PARTIAL_OPTIMAL"
            explanation = (
                f"Assigned {len(assignments)} of {len(eligible_leads)} lead(s) with total "
                f"matching score {round(total_matching_score, 2)}; {len(unassigned)} lead(s) "
                "remained unassigned due to capacity or eligibility limits."
            )
        else:
            optimization_status = "OPTIMAL"
            explanation = (
                f"Optimally assigned all {len(assignments)} lead(s) with total matching score "
                f"{round(total_matching_score, 2)}."
            )

        return {
            "solver_used": solver_used,
            "ortools_available": ORTOOLS_AVAILABLE,
            "optimization_status": optimization_status,
            "explanation": explanation,
            "committed": commit,
            "total_candidate_leads": len(eligible_leads),
            "assigned_count": len(assignments),
            "unassigned_count": len(unassigned),
            "skipped_duplicate_count": len(skipped_duplicates),
            "total_matching_score": round(total_matching_score, 2),
            "average_match_score": round(
                total_matching_score / len(assignments), 2
            )
            if assignments
            else 0.0,
            "assignments": assignments,
            "unassigned": unassigned,
            "skipped_duplicates": skipped_duplicates,
        }

    @staticmethod
    def _objective_weight(
        lead: Lead, evaluation: CandidateEvaluation, prioritize_high_priority: bool
    ) -> int:
        """Convert score (and optional priority tie-breaker) to an integer objective weight."""
        score_scaled = int(round(evaluation.total_score * 100))
        priority_bonus = PRIORITY_RANK.get(lead.priority, 1) if prioritize_high_priority else 0
        return score_scaled * 10 + priority_bonus

    def _solve_with_ortools(
        self,
        leads: Sequence[Lead],
        reps: Sequence[Representative],
        evaluations_by_lead: Dict[str, Dict[str, CandidateEvaluation]],
        prioritize_high_priority: bool,
    ) -> List[Tuple[int, int]]:
        """Solve exact binary assignment optimization using Google OR-Tools CP-SAT."""
        model = _ortools_cp_model.CpModel()
        x: Dict[Tuple[int, int], Any] = {}

        for i, lead in enumerate(leads):
            for j, rep in enumerate(reps):
                ev = evaluations_by_lead[lead.lead_id][rep.representative_id]
                if ev.eligible:
                    x[(i, j)] = model.NewBoolVar(f"x_{i}_{j}")

        # Each lead assigned to at most 1 representative
        for i in range(len(leads)):
            lead_vars = [x[(i, j)] for j in range(len(reps)) if (i, j) in x]
            if lead_vars:
                model.Add(sum(lead_vars) <= 1)

        # Each representative does not exceed remaining capacity
        for j, rep in enumerate(reps):
            rep_vars = [x[(i, j)] for i in range(len(leads)) if (i, j) in x]
            if rep_vars:
                model.Add(sum(rep_vars) <= rep.get_remaining_capacity())

        # Maximize total matching score
        objective_terms = []
        for (i, j), var in x.items():
            ev = evaluations_by_lead[leads[i].lead_id][reps[j].representative_id]
            weight = self._objective_weight(leads[i], ev, prioritize_high_priority)
            objective_terms.append(weight * var)

        if objective_terms:
            model.Maximize(sum(objective_terms))

        solver = _ortools_cp_model.CpSolver()
        status = solver.Solve(model)
        if status not in (_ortools_cp_model.OPTIMAL, _ortools_cp_model.FEASIBLE):
            return []

        return [
            (i, j)
            for (i, j), var in x.items()
            if solver.Value(var) == 1
        ]

    def _solve_with_fallback(
        self,
        leads: Sequence[Lead],
        reps: Sequence[Representative],
        evaluations_by_lead: Dict[str, Dict[str, CandidateEvaluation]],
        prioritize_high_priority: bool,
    ) -> List[Tuple[int, int]]:
        """Pure-Python maximum-weight bipartite matching fallback when OR-Tools is absent."""
        num_leads = len(leads)
        num_reps = len(reps)
        source = 0
        lead_offset = 1
        rep_offset = 1 + num_leads
        sink = 1 + num_leads + num_reps

        mcmf = _MinCostMaxFlow(sink + 1)
        edge_lookup: List[Tuple[int, int, int, int]] = []

        for i in range(num_leads):
            mcmf.add_edge(source, lead_offset + i, 1, 0)

        for j, rep in enumerate(reps):
            cap = max(0, rep.get_remaining_capacity())
            if cap > 0:
                mcmf.add_edge(rep_offset + j, sink, cap, 0)

        for i, lead in enumerate(leads):
            for j, rep in enumerate(reps):
                ev = evaluations_by_lead[lead.lead_id][rep.representative_id]
                if ev.eligible:
                    weight = self._objective_weight(lead, ev, prioritize_high_priority)
                    if weight > 0:
                        e_idx = mcmf.add_edge(lead_offset + i, rep_offset + j, 1, -weight)
                        edge_lookup.append((i, j, lead_offset + i, e_idx))

        mcmf.solve(source, sink)

        chosen: List[Tuple[int, int]] = []
        for i, j, u_node, e_idx in edge_lookup:
            # Remaining capacity 0 on forward unit-capacity edge means flow == 1
            if mcmf.adj[u_node][e_idx][1] == 0:
                chosen.append((i, j))
        return chosen
