"""Unit tests for OR-Tools multi-lead optimizer and fallback solver."""

import os
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from member4_assignment_analytics.leads import Lead
from member4_assignment_analytics.optimization import AssignmentOptimizer
from member4_assignment_analytics.representatives import Representative


class _FakeLinearExpr:
    def __init__(self, terms=None) -> None:
        self.terms = list(terms or [])

    def __add__(self, other):
        if isinstance(other, _FakeLinearExpr):
            return _FakeLinearExpr(self.terms + other.terms)
        return _FakeLinearExpr(self.terms + [other])

    def __radd__(self, other):
        if other == 0:
            return self
        return self.__add__(other)

    def __le__(self, other):
        return ("le", self.terms, other)


class _FakeBoolVar:
    def __init__(self, name: str) -> None:
        self.name = name

    def __rmul__(self, other: int) -> _FakeLinearExpr:
        return _FakeLinearExpr([(other, self)])

    def __add__(self, other) -> _FakeLinearExpr:
        return _FakeLinearExpr([(1, self)]).__add__(other)

    def __radd__(self, other) -> _FakeLinearExpr:
        if other == 0:
            return _FakeLinearExpr([(1, self)])
        return _FakeLinearExpr([(1, self)]).__add__(other)

    def __le__(self, other) -> tuple:
        return ("le", [(1, self)], other)


class _FakeCpModel:
    def __init__(self) -> None:
        self.vars = []
        self.constraints = []
        self.objective = None

    def NewBoolVar(self, name: str) -> _FakeBoolVar:
        var = _FakeBoolVar(name)
        self.vars.append(var)
        return var

    def Add(self, expr) -> None:
        self.constraints.append(expr)

    def Maximize(self, expr) -> None:
        self.objective = expr


class _FakeCpSolver:
    OPTIMAL = 4
    FEASIBLE = 2

    def Solve(self, model: _FakeCpModel) -> int:
        return self.OPTIMAL

    def Value(self, var: _FakeBoolVar) -> int:
        return 1 if var.name == "x_0_0" else 0


class _FakeCpModelModule:
    OPTIMAL = _FakeCpSolver.OPTIMAL
    FEASIBLE = _FakeCpSolver.FEASIBLE
    CpModel = _FakeCpModel
    CpSolver = _FakeCpSolver


class TestAssignmentOptimizer(unittest.TestCase):
    """Tests global optimization, insufficient capacity, infeasibility, and OR-Tools integration."""

    def setUp(self):
        self.reps = [
            Representative(
                "R001", "Ananya", "Bengaluru", ["Oncology"], ["Hospitals"], 4, 5, True, [], {"sales": 90}
            ),
            Representative(
                "R002", "Rahul", "Bengaluru", ["Cardiology", "Oncology"], ["Hospitals"], 4, 5, True, [], {"sales": 70}
            ),
            Representative(
                "R003", "Priya", "Bengaluru", ["Oncology"], ["Hospitals"], 1, 5, False, [], {"sales": 95}
            ),
        ]

    def test_global_optimization_beats_greedy_and_respects_capacity(self):
        self.reps[0].previous_customer_relationships = ["Hospital Two"]
        leads = [
            Lead("L001", "Hospital One", "Bengaluru", "Oncology", "Hospitals", "High"),
            Lead("L002", "Hospital Two", "Bengaluru", "Oncology", "Hospitals", "Medium"),
            Lead("L003", "Hospital Three", "Mumbai", "Oncology", "Hospitals", "Low"),
            Lead("L004", "Hospital Four", "Bengaluru", "Oncology", "Hospitals", "High", assigned_rep_id="R001"),
        ]

        optimizer = AssignmentOptimizer()
        result = optimizer.optimize_assignments(leads, self.reps, commit=False, force_fallback=True)

        self.assertEqual(result["optimization_status"], "PARTIAL_OPTIMAL")
        self.assertEqual(result["assigned_count"], 2)
        self.assertEqual(result["unassigned_count"], 1)
        self.assertEqual(result["skipped_duplicate_count"], 1)
        self.assertEqual(result["unassigned"][0]["lead_id"], "L003")

        assigned_map = {item["lead_id"]: item["representative_id"] for item in result["assignments"]}
        self.assertEqual(assigned_map["L002"], "R001")
        self.assertEqual(assigned_map["L001"], "R002")

        # Preview mode leaves inputs unchanged
        self.assertEqual(self.reps[0].active_workload, 4)
        self.assertFalse(leads[0].is_assigned())

    def test_optimization_with_insufficient_capacity_and_infeasible_case(self):
        # 3 Bengaluru leads but only 2 open slots across available reps
        leads = [
            Lead("L010", "Hospital A", "Bengaluru", "Oncology", "Hospitals", "High"),
            Lead("L011", "Hospital B", "Bengaluru", "Cardiology", "Hospitals", "Medium"),
            Lead("L012", "Hospital C", "Bengaluru", "Oncology", "Hospitals", "Low"),
        ]
        optimizer = AssignmentOptimizer()
        result = optimizer.optimize_assignments(leads, self.reps, commit=True, force_fallback=True)

        self.assertEqual(result["optimization_status"], "PARTIAL_OPTIMAL")
        self.assertEqual(result["assigned_count"], 2)
        self.assertEqual(result["unassigned_count"], 1)
        self.assertEqual(self.reps[0].active_workload, 5)
        self.assertEqual(self.reps[1].active_workload, 5)
        self.assertEqual(self.reps[2].active_workload, 1)

        # Now all available reps are full -> completely infeasible
        infeasible = optimizer.optimize_assignments(
            [Lead("L013", "Hospital D", "Bengaluru", "Oncology", "Hospitals", "High")],
            self.reps,
            commit=False,
            force_fallback=True,
        )
        self.assertEqual(infeasible["optimization_status"], "INFEASIBLE_NO_ELIGIBLE_ASSIGNMENT")
        self.assertEqual(infeasible["assigned_count"], 0)
        self.assertEqual(infeasible["unassigned_count"], 1)

    def test_ortools_cp_model_builder_executed_when_available(self):
        leads = [Lead("L020", "Hospital Z", "Bengaluru", "Oncology", "Hospitals", "High")]
        optimizer = AssignmentOptimizer()
        with patch(
            "member4_assignment_analytics.optimization.ortools_optimizer.ORTOOLS_AVAILABLE",
            True,
        ), patch(
            "member4_assignment_analytics.optimization.ortools_optimizer._ortools_cp_model",
            _FakeCpModelModule,
        ):
            result = optimizer.optimize_assignments(leads, self.reps, commit=False)
            self.assertEqual(result["solver_used"], "ortools_cp_sat")
            self.assertEqual(result["optimization_status"], "OPTIMAL")
            self.assertEqual(result["assigned_count"], 1)
            self.assertEqual(result["assignments"][0]["representative_id"], "R001")


if __name__ == "__main__":
    unittest.main()
