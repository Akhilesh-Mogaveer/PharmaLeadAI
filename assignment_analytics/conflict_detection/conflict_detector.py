"""Fairness analysis and assignment conflict detection for PharmaLeadAI."""

import math
from dataclasses import asdict, dataclass
from typing import Any, Dict, List, Optional, Sequence

from ..leads.lead import Lead
from ..representatives.representative import Representative


@dataclass
class ConflictRecord:
    """Represents a detected assignment, capacity, territory, or fairness conflict."""

    conflict_type: str
    severity: str
    message: str
    lead_id: Optional[str] = None
    representative_id: Optional[str] = None
    details: Optional[Dict[str, Any]] = None

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


def compute_fairness_metrics(
    representatives: Sequence[Representative],
    additional_loads: Optional[Dict[str, int]] = None,
) -> Dict[str, Any]:
    """Compute utilization spread, standard deviation, and Jain's fairness index."""
    if not representatives:
        return {
            "representative_count": 0,
            "mean_utilization_pct": 0.0,
            "min_utilization_pct": 0.0,
            "max_utilization_pct": 0.0,
            "utilization_spread_pct": 0.0,
            "std_dev_utilization_pct": 0.0,
            "jain_fairness_index": 1.0,
            "rep_utilizations": [],
        }

    extra = additional_loads or {}
    rep_utils: List[Dict[str, Any]] = []
    utilizations: List[float] = []

    for rep in representatives:
        projected_load = rep.active_workload + extra.get(rep.representative_id, 0)
        util_pct = (projected_load / rep.maximum_capacity) * 100.0 if rep.maximum_capacity > 0 else 0.0
        utilizations.append(util_pct)
        rep_utils.append(
            {
                "representative_id": rep.representative_id,
                "name": rep.name,
                "territory": rep.territory,
                "projected_workload": projected_load,
                "maximum_capacity": rep.maximum_capacity,
                "utilization_pct": round(util_pct, 2),
            }
        )

    n = len(utilizations)
    mean_u = sum(utilizations) / n
    variance = sum((u - mean_u) ** 2 for u in utilizations) / n
    std_dev = math.sqrt(variance)

    sum_sq = sum(u ** 2 for u in utilizations)
    if sum_sq == 0:
        jain_index = 1.0
    else:
        jain_index = (sum(utilizations) ** 2) / (n * sum_sq)

    min_u = min(utilizations)
    max_u = max(utilizations)

    return {
        "representative_count": n,
        "mean_utilization_pct": round(mean_u, 2),
        "min_utilization_pct": round(min_u, 2),
        "max_utilization_pct": round(max_u, 2),
        "utilization_spread_pct": round(max_u - min_u, 2),
        "std_dev_utilization_pct": round(std_dev, 2),
        "jain_fairness_index": round(jain_index, 4),
        "rep_utilizations": rep_utils,
    }


class ConflictDetector:
    """Detects workload imbalance, duplicates, availability, capacity, and fit conflicts."""

    def __init__(
        self,
        imbalance_spread_threshold_pct: float = 35.0,
        imbalance_std_threshold_pct: float = 20.0,
    ) -> None:
        self.imbalance_spread_threshold_pct = imbalance_spread_threshold_pct
        self.imbalance_std_threshold_pct = imbalance_std_threshold_pct

    def detect_conflicts(
        self,
        leads: Sequence[Lead],
        representatives: Sequence[Representative],
        proposed_assignments: Optional[Sequence[Dict[str, str]]] = None,
    ) -> Dict[str, Any]:
        """Run all conflict checks and return a structured conflict report."""
        conflicts: List[ConflictRecord] = []
        rep_map = {rep.representative_id: rep for rep in representatives}
        lead_map: Dict[str, Lead] = {}

        # 1. Detect duplicate lead records in the input list
        for lead in leads:
            if lead.lead_id in lead_map:
                conflicts.append(
                    ConflictRecord(
                        conflict_type="duplicate_lead",
                        severity="high",
                        lead_id=lead.lead_id,
                        message=f"Duplicate lead ID '{lead.lead_id}' found in lead dataset.",
                    )
                )
            else:
                lead_map[lead.lead_id] = lead

        # Track assignments from both existing assigned leads and proposed assignments
        proposed_by_lead: Dict[str, List[str]] = {}
        additional_loads: Dict[str, int] = {}

        if proposed_assignments:
            for item in proposed_assignments:
                l_id = item.get("lead_id")
                r_id = item.get("representative_id") or item.get("selected_rep_id")
                if not l_id or not r_id:
                    conflicts.append(
                        ConflictRecord(
                            conflict_type="invalid_assignment_record",
                            severity="high",
                            lead_id=l_id,
                            representative_id=r_id,
                            message="Proposed assignment is missing lead_id or representative_id.",
                        )
                    )
                    continue

                proposed_by_lead.setdefault(l_id, []).append(r_id)
                additional_loads[r_id] = additional_loads.get(r_id, 0) + 1

        # 2. Detect duplicate assignments in proposed batch or against already-assigned leads
        for l_id, rep_ids in proposed_by_lead.items():
            if len(rep_ids) > 1:
                conflicts.append(
                    ConflictRecord(
                        conflict_type="duplicate_assignment",
                        severity="high",
                        lead_id=l_id,
                        message=(
                            f"Lead '{l_id}' is assigned multiple times in proposed batch: "
                            f"{', '.join(rep_ids)}."
                        ),
                        details={"representative_ids": rep_ids},
                    )
                )
            existing_lead = lead_map.get(l_id)
            if existing_lead and existing_lead.is_assigned():
                conflicts.append(
                    ConflictRecord(
                        conflict_type="duplicate_assignment",
                        severity="high",
                        lead_id=l_id,
                        representative_id=rep_ids[0],
                        message=(
                            f"Lead '{l_id}' is already assigned to '{existing_lead.assigned_rep_id}' "
                            f"and cannot be double-assigned to '{rep_ids[0]}'."
                        ),
                    )
                )

        # Build unified effective assignment pairs (lead, rep_id) to validate fit & availability
        effective_pairs: List[tuple[Lead, str]] = []
        for lead in lead_map.values():
            if lead.assigned_rep_id:
                effective_pairs.append((lead, lead.assigned_rep_id))
        if proposed_assignments:
            for item in proposed_assignments:
                l_id = item.get("lead_id")
                r_id = item.get("representative_id") or item.get("selected_rep_id")
                if l_id in lead_map and r_id:
                    effective_pairs.append((lead_map[l_id], r_id))

        # 3. Validate unavailable reps, territory mismatches, and specialization mismatches
        for lead, rep_id in effective_pairs:
            rep = rep_map.get(rep_id)
            if rep is None:
                conflicts.append(
                    ConflictRecord(
                        conflict_type="unknown_representative",
                        severity="high",
                        lead_id=lead.lead_id,
                        representative_id=rep_id,
                        message=f"Lead '{lead.lead_id}' references unknown representative '{rep_id}'.",
                    )
                )
                continue

            if not rep.availability:
                conflicts.append(
                    ConflictRecord(
                        conflict_type="unavailable_representative",
                        severity="high",
                        lead_id=lead.lead_id,
                        representative_id=rep.representative_id,
                        message=(
                            f"Lead '{lead.lead_id}' is assigned to unavailable representative "
                            f"'{rep.name}' ({rep.representative_id})."
                        ),
                    )
                )

            lead_terr = lead.territory.strip().lower()
            rep_terr = rep.territory.strip().lower()
            if lead_terr != rep_terr and lead_terr not in rep_terr and rep_terr not in lead_terr:
                conflicts.append(
                    ConflictRecord(
                        conflict_type="territory_mismatch",
                        severity="medium",
                        lead_id=lead.lead_id,
                        representative_id=rep.representative_id,
                        message=(
                            f"Territory mismatch for lead '{lead.lead_id}' ({lead.territory}) "
                            f"assigned to '{rep.name}' ({rep.territory})."
                        ),
                    )
                )

            rep_products = [p.strip().lower() for p in (rep.product_specialization or [])]
            lead_product = lead.product.strip().lower()
            if lead_product not in rep_products and not any(
                lead_product in p or p in lead_product for p in rep_products
            ):
                conflicts.append(
                    ConflictRecord(
                        conflict_type="specialization_mismatch",
                        severity="low",
                        lead_id=lead.lead_id,
                        representative_id=rep.representative_id,
                        message=(
                            f"Specialization mismatch: lead '{lead.lead_id}' needs '{lead.product}', "
                            f"but '{rep.name}' specializes in {', '.join(rep.product_specialization) or 'none'}."
                        ),
                    )
                )

        # 4. Capacity violations (current + proposed)
        for rep in representatives:
            projected = rep.active_workload + additional_loads.get(rep.representative_id, 0)
            if projected > rep.maximum_capacity:
                conflicts.append(
                    ConflictRecord(
                        conflict_type="capacity_violation",
                        severity="high",
                        representative_id=rep.representative_id,
                        message=(
                            f"Capacity violation for '{rep.name}' ({rep.representative_id}): "
                            f"projected workload {projected} exceeds maximum {rep.maximum_capacity}."
                        ),
                        details={
                            "active_workload": rep.active_workload,
                            "additional_proposed": additional_loads.get(rep.representative_id, 0),
                            "maximum_capacity": rep.maximum_capacity,
                        },
                    )
                )

        # 5. Workload imbalance / fairness check
        fairness = compute_fairness_metrics(representatives, additional_loads=additional_loads)
        if len(representatives) >= 2 and (
            fairness["utilization_spread_pct"] > self.imbalance_spread_threshold_pct
            or fairness["std_dev_utilization_pct"] > self.imbalance_std_threshold_pct
        ):
            conflicts.append(
                ConflictRecord(
                    conflict_type="workload_imbalance",
                    severity="medium",
                    message=(
                        f"Workload imbalance detected across representatives: utilization spread is "
                        f"{fairness['utilization_spread_pct']}% (std dev {fairness['std_dev_utilization_pct']}%)."
                    ),
                    details={
                        "utilization_spread_pct": fairness["utilization_spread_pct"],
                        "std_dev_utilization_pct": fairness["std_dev_utilization_pct"],
                        "jain_fairness_index": fairness["jain_fairness_index"],
                    },
                )
            )

        counts_by_type: Dict[str, int] = {}
        counts_by_severity: Dict[str, int] = {"high": 0, "medium": 0, "low": 0}
        for c in conflicts:
            counts_by_type[c.conflict_type] = counts_by_type.get(c.conflict_type, 0) + 1
            counts_by_severity[c.severity] = counts_by_severity.get(c.severity, 0) + 1

        return {
            "total_conflicts": len(conflicts),
            "has_critical_conflicts": counts_by_severity["high"] > 0,
            "counts_by_severity": counts_by_severity,
            "counts_by_type": counts_by_type,
            "fairness_metrics": fairness,
            "conflicts": [c.to_dict() for c in conflicts],
        }
