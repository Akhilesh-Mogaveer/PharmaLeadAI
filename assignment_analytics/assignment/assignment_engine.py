"""Configurable intelligent lead assignment engine for PharmaLeadAI."""

from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Sequence

from ..leads.lead import Lead
from ..representatives.representative import Representative

PRIORITY_RANK = {
    "High": 3,
    "Hot": 3,
    "Medium": 2,
    "Warm": 2,
    "Low": 1,
    "Cold": 1,
}


@dataclass
class AssignmentWeights:
    """Configurable weights for representative-to-lead matching."""

    territory: float = 25.0
    product_specialization: float = 25.0
    customer_expertise: float = 15.0
    capacity: float = 15.0
    previous_relationship: float = 10.0
    performance: float = 10.0

    def __post_init__(self) -> None:
        fields_to_check = (
            self.territory,
            self.product_specialization,
            self.customer_expertise,
            self.capacity,
            self.previous_relationship,
            self.performance,
        )
        if any(value < 0 for value in fields_to_check):
            raise ValueError("Assignment weights cannot be negative.")
        if sum(fields_to_check) <= 0:
            raise ValueError("Sum of assignment weights must be positive.")

    @property
    def total(self) -> float:
        return (
            self.territory
            + self.product_specialization
            + self.customer_expertise
            + self.capacity
            + self.previous_relationship
            + self.performance
        )

    def to_dict(self) -> Dict[str, float]:
        return asdict(self)


@dataclass
class CandidateEvaluation:
    """Explainable evaluation of a single representative for a lead."""

    representative_id: str
    representative_name: str
    territory: str
    eligible: bool
    total_score: float
    breakdown: Dict[str, float]
    reasons: List[str]
    constraint_failures: List[str]
    active_workload: int
    maximum_capacity: int
    remaining_capacity: int

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class AssignmentDecision:
    """Result of assigning (or attempting to assign) a single lead."""

    lead_id: str
    assigned: bool
    status: str
    selected_rep_id: Optional[str] = None
    selected_rep_name: Optional[str] = None
    match_score: Optional[float] = None
    explanation: str = ""
    reasons: List[str] = field(default_factory=list)
    ranked_candidates: List[Dict[str, Any]] = field(default_factory=list)
    timestamp: str = field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


def _normalize_text(value: str) -> str:
    return value.strip().lower()


def _extract_performance_ratio(performance_history: Any) -> Optional[float]:
    """Extract a [0, 1] performance ratio from valid performance data, if any."""
    if not isinstance(performance_history, dict) or not performance_history:
        return None

    signals: List[float] = []

    def _is_valid_number(value: Any) -> bool:
        return (
            isinstance(value, (int, float))
            and not isinstance(value, bool)
            and value >= 0
        )

    if _is_valid_number(performance_history.get("conversion_rate")):
        val = float(performance_history["conversion_rate"])
        signals.append(max(0.0, min(1.0, val / 100.0 if val > 1.0 else val)))

    if _is_valid_number(performance_history.get("sales")):
        val = float(performance_history["sales"])
        signals.append(max(0.0, min(1.0, val / 100.0)))

    if _is_valid_number(performance_history.get("score")):
        val = float(performance_history["score"])
        signals.append(max(0.0, min(1.0, val / 100.0 if val > 1.0 else val)))

    if _is_valid_number(performance_history.get("rating")):
        val = float(performance_history["rating"])
        signals.append(max(0.0, min(1.0, val / 5.0)))

    if not signals:
        return None
    return sum(signals) / len(signals)


class AssignmentEngine:
    """Scores, ranks, explains, and executes intelligent lead-to-rep assignments."""

    def __init__(
        self,
        weights: Optional[AssignmentWeights] = None,
        strict_territory: bool = True,
        require_product_match: bool = False,
    ) -> None:
        self.weights = weights or AssignmentWeights()
        self.strict_territory = strict_territory
        self.require_product_match = require_product_match
        self.assignment_history: List[AssignmentDecision] = []

    def evaluate_candidate(
        self,
        lead: Lead,
        rep: Representative,
        weights: Optional[AssignmentWeights] = None,
    ) -> CandidateEvaluation:
        """Compute eligibility, configurable match score, and explanation for one rep."""
        active_weights = weights or self.weights
        total_weight = active_weights.total

        reasons: List[str] = []
        constraint_failures: List[str] = []

        # 1. Availability & capacity checks
        if not rep.availability:
            constraint_failures.append(f"Representative {rep.name} is marked unavailable.")
        if not rep.has_capacity():
            constraint_failures.append(
                f"Capacity limit reached ({rep.active_workload}/{rep.maximum_capacity})."
            )

        # 2. Territory alignment
        lead_territory = _normalize_text(lead.territory)
        rep_territory = _normalize_text(rep.territory)
        territory_exact = lead_territory == rep_territory
        territory_partial = (
            not territory_exact
            and (lead_territory in rep_territory or rep_territory in lead_territory)
        )
        if territory_exact:
            territory_ratio = 1.0
            reasons.append(f"Exact territory match ({rep.territory}).")
        elif territory_partial:
            territory_ratio = 0.75
            reasons.append(f"Regional territory overlap ({rep.territory} ~ {lead.territory}).")
        else:
            territory_ratio = 0.0
            if self.strict_territory:
                constraint_failures.append(
                    f"Territory mismatch: lead is in '{lead.territory}', rep covers '{rep.territory}'."
                )
            else:
                reasons.append(
                    f"Cross-territory fallback ({rep.territory} vs {lead.territory})."
                )

        # 3. Product specialization
        rep_products = [_normalize_text(p) for p in (rep.product_specialization or [])]
        lead_product = _normalize_text(lead.product)
        product_exact = lead_product in rep_products
        product_partial = not product_exact and any(
            lead_product in p or p in lead_product for p in rep_products
        )
        if product_exact:
            product_ratio = 1.0
            reasons.append(f"Direct product specialization in '{lead.product}'.")
        elif product_partial:
            product_ratio = 0.7
            reasons.append(f"Related product specialization for '{lead.product}'.")
        else:
            product_ratio = 0.15
            if self.require_product_match:
                constraint_failures.append(
                    f"Missing required product specialization '{lead.product}'."
                )
            else:
                reasons.append(
                    f"No direct specialization in '{lead.product}' (holds: {', '.join(rep.product_specialization) or 'none'})."
                )

        # 4. Customer segment expertise
        rep_segments = [_normalize_text(s) for s in (rep.customer_segment_expertise or [])]
        lead_segment = _normalize_text(lead.customer_type)
        segment_match = lead_segment in rep_segments or any(
            lead_segment in s or s in lead_segment for s in rep_segments
        )
        if segment_match:
            segment_ratio = 1.0
            reasons.append(f"Customer segment expertise matches '{lead.customer_type}'.")
        else:
            segment_ratio = 0.25
            reasons.append(f"Limited expertise in '{lead.customer_type}' segment.")

        # 5. Spare capacity ratio
        remaining = max(0, rep.get_remaining_capacity())
        capacity_ratio = remaining / rep.maximum_capacity if rep.maximum_capacity > 0 else 0.0
        if remaining > 0:
            reasons.append(
                f"Available capacity: {remaining} open slot(s) ({rep.active_workload}/{rep.maximum_capacity})."
            )

        # 6. Previous customer relationships
        relationships = {
            _normalize_text(item) for item in (rep.previous_customer_relationships or [])
        }
        has_relationship = _normalize_text(lead.customer_name) in relationships or (
            lead.customer_id is not None
            and _normalize_text(lead.customer_id) in relationships
        )
        if has_relationship:
            relationship_ratio = 1.0
            reasons.append(f"Prior relationship with customer '{lead.customer_name}'.")
        else:
            relationship_ratio = 0.0

        # 7. Performance history (strictly from supplied data; no fabricated metrics)
        perf_ratio = _extract_performance_ratio(rep.performance_history)
        if perf_ratio is not None:
            reasons.append(
                f"Historical performance indicator factored ({round(perf_ratio * 100, 1)}%)."
            )
            effective_perf_ratio = perf_ratio
        else:
            effective_perf_ratio = 0.0

        breakdown = {
            "territory": round((territory_ratio * active_weights.territory * 100.0) / total_weight, 2),
            "product_specialization": round(
                (product_ratio * active_weights.product_specialization * 100.0) / total_weight, 2
            ),
            "customer_expertise": round(
                (segment_ratio * active_weights.customer_expertise * 100.0) / total_weight, 2
            ),
            "capacity": round((capacity_ratio * active_weights.capacity * 100.0) / total_weight, 2),
            "previous_relationship": round(
                (relationship_ratio * active_weights.previous_relationship * 100.0) / total_weight,
                2,
            ),
            "performance": round(
                (effective_perf_ratio * active_weights.performance * 100.0) / total_weight, 2
            ),
        }

        raw_total = round(sum(breakdown.values()), 2)
        eligible = len(constraint_failures) == 0
        total_score = raw_total if eligible else round(raw_total * 0.5, 2)

        return CandidateEvaluation(
            representative_id=rep.representative_id,
            representative_name=rep.name,
            territory=rep.territory,
            eligible=eligible,
            total_score=min(100.0, total_score),
            breakdown=breakdown,
            reasons=reasons,
            constraint_failures=constraint_failures,
            active_workload=rep.active_workload,
            maximum_capacity=rep.maximum_capacity,
            remaining_capacity=remaining,
        )

    def rank_representatives(
        self,
        lead: Lead,
        representatives: Sequence[Representative],
        include_ineligible: bool = True,
        weights: Optional[AssignmentWeights] = None,
    ) -> List[CandidateEvaluation]:
        """Rank representatives for a lead by eligibility, score, and remaining capacity."""
        evaluations = [
            self.evaluate_candidate(lead, rep, weights=weights) for rep in representatives
        ]
        if not include_ineligible:
            evaluations = [ev for ev in evaluations if ev.eligible]

        evaluations.sort(
            key=lambda ev: (
                -(1 if ev.eligible else 0),
                -ev.total_score,
                -ev.remaining_capacity,
                ev.representative_id,
            )
        )
        return evaluations

    def select_best_representative(
        self,
        lead: Lead,
        representatives: Sequence[Representative],
        weights: Optional[AssignmentWeights] = None,
    ) -> Optional[CandidateEvaluation]:
        """Return the top eligible representative evaluation, or None if none qualify."""
        eligible = self.rank_representatives(
            lead, representatives, include_ineligible=False, weights=weights
        )
        return eligible[0] if eligible else None

    def explain_decision(
        self, lead: Lead, candidate: Optional[CandidateEvaluation], ranked: List[CandidateEvaluation]
    ) -> str:
        """Build a clear natural-language explanation of an assignment outcome."""
        if candidate is not None:
            top_reasons = "; ".join(candidate.reasons[:4])
            return (
                f"Assigned lead {lead.lead_id} ({lead.customer_name}) to "
                f"{candidate.representative_name} ({candidate.representative_id}) "
                f"with match score {candidate.total_score}/100. Reasons: {top_reasons}"
            )

        if not ranked:
            return f"Lead {lead.lead_id} left unassigned: no representatives provided."

        failure_summary = "; ".join(
            f"{ev.representative_name}: {', '.join(ev.constraint_failures)}"
            for ev in ranked[:3]
            if ev.constraint_failures
        )
        return (
            f"Lead {lead.lead_id} ({lead.customer_name}) left unassigned: "
            f"no eligible representative available. Constraints: {failure_summary}"
        )

    def assign_lead(
        self,
        lead: Lead,
        representatives: Sequence[Representative],
        commit: bool = True,
        weights: Optional[AssignmentWeights] = None,
        record_history: Optional[bool] = None,
    ) -> AssignmentDecision:
        """Assign a single lead to the best eligible representative with duplicate prevention."""
        should_record = commit if record_history is None else record_history

        if lead.is_assigned():
            decision = AssignmentDecision(
                lead_id=lead.lead_id,
                assigned=False,
                status="duplicate_prevented",
                selected_rep_id=lead.assigned_rep_id,
                explanation=(
                    f"Skipped lead {lead.lead_id}: already assigned to '{lead.assigned_rep_id}'."
                ),
            )
            if should_record:
                self.assignment_history.append(decision)
            return decision

        ranked = self.rank_representatives(
            lead, representatives, include_ineligible=True, weights=weights
        )
        best = next((ev for ev in ranked if ev.eligible), None)

        if best is None:
            decision = AssignmentDecision(
                lead_id=lead.lead_id,
                assigned=False,
                status="unassigned",
                explanation=self.explain_decision(lead, None, ranked),
                ranked_candidates=[ev.to_dict() for ev in ranked],
            )
            if should_record:
                self.assignment_history.append(decision)
            return decision

        if commit:
            rep_lookup = {rep.representative_id: rep for rep in representatives}
            selected_rep = rep_lookup[best.representative_id]
            lead.assign_to(selected_rep.representative_id)
            selected_rep.active_workload += 1

        decision = AssignmentDecision(
            lead_id=lead.lead_id,
            assigned=True,
            status="assigned",
            selected_rep_id=best.representative_id,
            selected_rep_name=best.representative_name,
            match_score=best.total_score,
            explanation=self.explain_decision(lead, best, ranked),
            reasons=best.reasons,
            ranked_candidates=[ev.to_dict() for ev in ranked],
        )
        if should_record:
            self.assignment_history.append(decision)
        return decision

    def assign_batch(
        self,
        leads: Sequence[Lead],
        representatives: Sequence[Representative],
        prioritize_leads: bool = True,
        commit: bool = True,
        weights: Optional[AssignmentWeights] = None,
    ) -> Dict[str, Any]:
        """Assign multiple leads sequentially while respecting live capacity and duplicates."""
        ordered_leads = list(leads)
        if prioritize_leads:
            ordered_leads.sort(
                key=lambda lead: (
                    PRIORITY_RANK.get(lead.priority, 0),
                    lead.qualification_score or 0.0,
                    lead.estimated_value,
                ),
                reverse=True,
            )

        decisions: List[AssignmentDecision] = []
        assigned_decisions: List[Dict[str, Any]] = []
        unassigned_leads: List[Dict[str, Any]] = []
        skipped_duplicates: List[Dict[str, Any]] = []

        # When commit=False, simulate capacity consumption on shallow workload copies.
        working_reps = list(representatives)
        if not commit:
            working_reps = [
                Representative(
                    representative_id=rep.representative_id,
                    name=rep.name,
                    territory=rep.territory,
                    product_specialization=list(rep.product_specialization),
                    customer_segment_expertise=list(rep.customer_segment_expertise),
                    active_workload=rep.active_workload,
                    maximum_capacity=rep.maximum_capacity,
                    availability=rep.availability,
                    previous_customer_relationships=list(rep.previous_customer_relationships),
                    performance_history=dict(rep.performance_history),
                )
                for rep in representatives
            ]

        for lead in ordered_leads:
            if commit:
                decision = self.assign_lead(lead, working_reps, commit=True, weights=weights)
            else:
                # Dry-run: evaluate without mutating lead, while tracking simulated rep capacity.
                decision = self.assign_lead(lead, working_reps, commit=False, weights=weights)
                if decision.assigned and decision.selected_rep_id:
                    for rep in working_reps:
                        if rep.representative_id == decision.selected_rep_id:
                            rep.active_workload += 1
                            break

            decisions.append(decision)
            if decision.status == "assigned":
                assigned_decisions.append(decision.to_dict())
            elif decision.status == "duplicate_prevented":
                skipped_duplicates.append(decision.to_dict())
            else:
                unassigned_leads.append(decision.to_dict())

        return {
            "strategy": "greedy_weighted_scoring",
            "total_leads_processed": len(ordered_leads),
            "assigned_count": len(assigned_decisions),
            "unassigned_count": len(unassigned_leads),
            "skipped_duplicate_count": len(skipped_duplicates),
            "assignments": assigned_decisions,
            "unassigned": unassigned_leads,
            "skipped_duplicates": skipped_duplicates,
        }
