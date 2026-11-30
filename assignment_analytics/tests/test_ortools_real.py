"""Genuine integration tests using the real Google OR-Tools CP-SAT solver."""

import os
import sys
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from member4_assignment_analytics.leads import Lead
from member4_assignment_analytics.optimization import ORTOOLS_AVAILABLE, AssignmentOptimizer
from member4_assignment_analytics.representatives import Representative


@unittest.skipUnless(ORTOOLS_AVAILABLE, "Real Google OR-Tools package is not installed in this environment.")
class TestRealORToolsOptimizer(unittest.TestCase):
    """Executes the real ortools.sat.python.cp_model CP-SAT solver across all edge cases."""

    def test_multi_lead_multi_rep_different_capacities_and_matching(self):
        reps = [
            Representative(
                "R001", "Ananya", "Bengaluru", ["Oncology"], ["Multispecialty Hospital"],
                3, 4, True, ["ORG-101"], {"conversion_rate": 42.0}
            ),  # 1 open slot
            Representative(
                "R002", "Rahul", "Bengaluru", ["Cardiology", "Oncology"], ["Multispecialty Hospital", "Specialty Clinic"],
                1, 4, True, [], {"conversion_rate": 35.0}
            ),  # 3 open slots
            Representative(
                "R003", "Priya", "Mumbai", ["Diagnostics"], ["Diagnostic Laboratory"],
                0, 2, True, [], {"conversion_rate": 38.0}
            ),  # 2 open slots
        ]
        leads = [
            Lead("L001", "ABC Hospital", "Bengaluru", "Oncology", "Multispecialty Hospital", "High", customer_id="ORG-101"),
            Lead("L002", "Heart Care", "Bengaluru", "Cardiology", "Multispecialty Hospital", "High"),
            Lead("L003", "Care Clinic", "Bengaluru", "Oncology", "Specialty Clinic", "Medium"),
            Lead("L004", "Metro Lab", "Mumbai", "Diagnostics", "Diagnostic Laboratory", "Medium"),
        ]

        optimizer = AssignmentOptimizer()
        ortools_res = optimizer.optimize_assignments(leads, reps, commit=False, force_fallback=False)
        fallback_res = optimizer.optimize_assignments(leads, reps, commit=False, force_fallback=True)

        self.assertTrue(ortools_res["ortools_available"])
        self.assertEqual(ortools_res["solver_used"], "ortools_cp_sat")
        self.assertEqual(ortools_res["optimization_status"], "OPTIMAL")
        self.assertEqual(ortools_res["assigned_count"], 4)
        self.assertEqual(ortools_res["unassigned_count"], 0)
        # Real CP-SAT must match the exact optimal total score of Min-Cost Max-Flow fallback
        self.assertAlmostEqual(
            ortools_res["total_matching_score"], fallback_res["total_matching_score"], places=2
        )

        assigned_map = {a["lead_id"]: a["representative_id"] for a in ortools_res["assignments"]}
        self.assertEqual(assigned_map["L001"], "R001")
        self.assertEqual(assigned_map["L002"], "R002")
        self.assertEqual(assigned_map["L003"], "R002")
        self.assertEqual(assigned_map["L004"], "R003")

    def test_unavailable_rep_and_more_leads_than_capacity(self):
        reps = [
            Representative("R001", "Ananya", "Bengaluru", ["Oncology"], ["Hospitals"], 4, 5, True, [], {"sales": 90}),
            Representative("R002", "Vikram", "Bengaluru", ["Oncology"], ["Hospitals"], 0, 5, False, [], {"sales": 99}),
        ]
        leads = [
            Lead("L010", "Hospital A", "Bengaluru", "Oncology", "Hospitals", "High"),
            Lead("L011", "Hospital B", "Bengaluru", "Oncology", "Hospitals", "Medium"),
            Lead("L012", "Hospital C", "Bengaluru", "Oncology", "Hospitals", "Low"),
        ]

        optimizer = AssignmentOptimizer()
        result = optimizer.optimize_assignments(leads, reps, commit=True, force_fallback=False)

        self.assertEqual(result["solver_used"], "ortools_cp_sat")
        self.assertEqual(result["optimization_status"], "PARTIAL_OPTIMAL")
        self.assertEqual(result["assigned_count"], 1)
        self.assertEqual(result["unassigned_count"], 2)
        self.assertEqual(result["assignments"][0]["lead_id"], "L010")
        self.assertEqual(result["assignments"][0]["representative_id"], "R001")
        self.assertEqual(reps[0].active_workload, 5)
        self.assertEqual(reps[1].active_workload, 0)  # Unavailable rep untouched

    def test_no_valid_assignment_and_duplicate_prevention(self):
        reps = [
            Representative("R001", "Ananya", "Bengaluru", ["Oncology"], ["Hospitals"], 2, 5, True, [], {}),
        ]
        leads = [
            Lead("L020", "Delhi Neuro", "Delhi", "Neurology", "Hospitals", "High"),
            Lead("L021", "Already Assigned", "Bengaluru", "Oncology", "Hospitals", "High", assigned_rep_id="R001"),
        ]

        optimizer = AssignmentOptimizer()
        result = optimizer.optimize_assignments(leads, reps, commit=False, force_fallback=False)

        self.assertEqual(result["solver_used"], "ortools_cp_sat")
        self.assertEqual(result["optimization_status"], "INFEASIBLE_NO_ELIGIBLE_ASSIGNMENT")
        self.assertEqual(result["assigned_count"], 0)
        self.assertEqual(result["unassigned_count"], 1)
        self.assertEqual(result["skipped_duplicate_count"], 1)
        self.assertEqual(result["unassigned"][0]["lead_id"], "L020")

    def test_global_score_maximization_over_greedy(self):
        # Rep 1 (1 slot) has prior relationship with L031 (Medium); Rep 2 (1 slot) has no relationship
        # with either but covers Bengaluru + Oncology. Global optimum assigns L031 -> R001 and L030 -> R002.
        reps = [
            Representative("R001", "Ananya", "Bengaluru", ["Oncology"], ["Hospitals"], 4, 5, True, ["ORG-B"], {"sales": 85}),
            Representative("R002", "Rahul", "Bengaluru", ["Oncology"], ["Hospitals"], 4, 5, True, [], {"sales": 85}),
        ]
        leads = [
            Lead("L030", "Hospital A", "Bengaluru", "Oncology", "Hospitals", "High", customer_id="ORG-A"),
            Lead("L031", "Hospital B", "Bengaluru", "Oncology", "Hospitals", "Medium", customer_id="ORG-B"),
        ]

        optimizer = AssignmentOptimizer()
        result = optimizer.optimize_assignments(leads, reps, commit=False, force_fallback=False)

        self.assertEqual(result["solver_used"], "ortools_cp_sat")
        self.assertEqual(result["assigned_count"], 2)
        assigned_map = {a["lead_id"]: a["representative_id"] for a in result["assignments"]}
        self.assertEqual(assigned_map["L031"], "R001")
        self.assertEqual(assigned_map["L030"], "R002")


if __name__ == "__main__":
    unittest.main()
