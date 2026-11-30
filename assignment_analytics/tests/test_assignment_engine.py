"""Unit tests for intelligent lead assignment engine."""

import os
import sys
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from member4_assignment_analytics.assignment import AssignmentEngine, AssignmentWeights
from member4_assignment_analytics.leads import Lead
from member4_assignment_analytics.representatives import Representative


class TestAssignmentEngine(unittest.TestCase):
    """Tests matching dimensions, eligibility limits, explanations, and duplicate prevention."""

    def setUp(self):
        self.reps = [
            Representative(
                representative_id="R001",
                name="Ananya",
                territory="Bengaluru",
                product_specialization=["Oncology", "Diagnostics"],
                customer_segment_expertise=["Multispecialty Hospital", "Specialty Clinic"],
                active_workload=2,
                maximum_capacity=5,
                availability=True,
                previous_customer_relationships=["ORG-101"],
                performance_history={"conversion_rate": 40, "sales": 88},
            ),
            Representative(
                representative_id="R002",
                name="Rahul",
                territory="Bengaluru",
                product_specialization=["Cardiology"],
                customer_segment_expertise=["Multispecialty Hospital"],
                active_workload=4,
                maximum_capacity=5,
                availability=True,
                previous_customer_relationships=[],
                performance_history={},
            ),
            Representative(
                representative_id="R003",
                name="Priya",
                territory="Mumbai",
                product_specialization=["Oncology"],
                customer_segment_expertise=["Multispecialty Hospital"],
                active_workload=1,
                maximum_capacity=5,
                availability=False,
                previous_customer_relationships=[],
                performance_history={"conversion_rate": 50},
            ),
            Representative(
                representative_id="R004",
                name="Karthik",
                territory="Bengaluru",
                product_specialization=["Oncology"],
                customer_segment_expertise=["Diagnostic Laboratory"],
                active_workload=5,
                maximum_capacity=5,
                availability=True,
                previous_customer_relationships=[],
                performance_history={"conversion_rate": 45},
            ),
        ]
        self.engine = AssignmentEngine()

    def test_territory_product_expertise_and_ranking(self):
        lead = Lead(
            "L001",
            "ABC Hospital",
            "Bengaluru",
            "Oncology",
            "Multispecialty Hospital",
            "High",
            customer_id="ORG-101",
            lead_source="Product Demo Request",
        )
        ranked = self.engine.rank_representatives(lead, self.reps)
        self.assertEqual(ranked[0].representative_id, "R001")
        self.assertTrue(ranked[0].eligible)
        self.assertEqual(ranked[0].breakdown["territory"], 25.0)
        self.assertEqual(ranked[0].breakdown["product_specialization"], 25.0)
        self.assertEqual(ranked[0].breakdown["customer_expertise"], 15.0)

        # Verify full-capacity R004 and unavailable R003 are marked ineligible
        by_id = {ev.representative_id: ev for ev in ranked}
        self.assertFalse(by_id["R004"].eligible)
        self.assertTrue(any("Capacity limit" in msg for msg in by_id["R004"].constraint_failures))
        self.assertFalse(by_id["R003"].eligible)
        self.assertTrue(any("unavailable" in msg for msg in by_id["R003"].constraint_failures))

        decision = self.engine.assign_lead(lead, self.reps, commit=True)
        self.assertTrue(decision.assigned)
        self.assertEqual(decision.selected_rep_id, "R001")
        self.assertEqual(lead.assigned_rep_id, "R001")
        self.assertEqual(self.reps[0].active_workload, 3)
        self.assertIn("Ananya", decision.explanation)

    def test_product_and_customer_expertise_scoring_differences(self):
        lead_lab = Lead(
            "L020",
            "Precision Diagnostics",
            "Bengaluru",
            "Diagnostics",
            "Diagnostic Laboratory",
            "Medium",
        )
        rep_match = Representative(
            "R010", "Neha", "Bengaluru", ["Diagnostics"], ["Diagnostic Laboratory"], 1, 5, True, [], {}
        )
        rep_mismatch = Representative(
            "R011", "Suresh", "Bengaluru", ["Vaccines"], ["Pharmacy"], 1, 5, True, [], {}
        )
        ev_match = self.engine.evaluate_candidate(lead_lab, rep_match)
        ev_mismatch = self.engine.evaluate_candidate(lead_lab, rep_mismatch)

        self.assertGreater(ev_match.breakdown["product_specialization"], ev_mismatch.breakdown["product_specialization"])
        self.assertGreater(ev_match.breakdown["customer_expertise"], ev_mismatch.breakdown["customer_expertise"])
        self.assertGreater(ev_match.total_score, ev_mismatch.total_score)

    def test_duplicate_assignment_prevented(self):
        lead = Lead(
            "L002",
            "XYZ Clinic",
            "Bengaluru",
            "Oncology",
            "Specialty Clinic",
            "Medium",
            assigned_rep_id="R001",
        )
        decision = self.engine.assign_lead(lead, self.reps)
        self.assertFalse(decision.assigned)
        self.assertEqual(decision.status, "duplicate_prevented")
        self.assertEqual(self.reps[0].active_workload, 2)

    def test_unassigned_when_no_eligible_rep(self):
        lead = Lead(
            "L003",
            "Mumbai Cancer Center",
            "Mumbai",
            "Oncology",
            "Multispecialty Hospital",
            "High",
        )
        decision = self.engine.assign_lead(lead, self.reps)
        self.assertFalse(decision.assigned)
        self.assertEqual(decision.status, "unassigned")
        self.assertIsNone(lead.assigned_rep_id)
        self.assertIn("left unassigned", decision.explanation)

    def test_configurable_weights_and_dry_run_batch(self):
        custom_weights = AssignmentWeights(
            territory=20,
            product_specialization=40,
            customer_expertise=10,
            capacity=20,
            previous_relationship=5,
            performance=5,
        )
        leads = [
            Lead("L010", "Hospital A", "Bengaluru", "Oncology", "Multispecialty Hospital", "High"),
            Lead("L011", "Hospital B", "Bengaluru", "Cardiology", "Multispecialty Hospital", "Medium"),
            Lead("L012", "Hospital C", "Chennai", "Oncology", "Multispecialty Hospital", "Low"),
        ]
        before_history_len = len(self.engine.assignment_history)
        result = self.engine.assign_batch(leads, self.reps, commit=False, weights=custom_weights)
        self.assertEqual(result["assigned_count"], 2)
        self.assertEqual(result["unassigned_count"], 1)
        # Dry run must not mutate original leads, rep workloads, or assignment history
        self.assertTrue(all(not lead.is_assigned() for lead in leads))
        self.assertEqual(self.reps[0].active_workload, 2)
        self.assertEqual(self.reps[1].active_workload, 4)
        self.assertEqual(len(self.engine.assignment_history), before_history_len)


if __name__ == "__main__":
    unittest.main()
