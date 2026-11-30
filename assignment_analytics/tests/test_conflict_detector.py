"""Unit tests for fairness metrics and conflict detection."""

import os
import sys
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from member4_assignment_analytics.conflict_detection import (
    ConflictDetector,
    compute_fairness_metrics,
)
from member4_assignment_analytics.leads import Lead
from member4_assignment_analytics.representatives import Representative


class TestConflictDetector(unittest.TestCase):
    """Tests detection of capacity, availability, duplicate, fit, and fairness conflicts."""

    def setUp(self):
        self.reps = [
            Representative(
                "R001", "Ananya", "Bengaluru", ["Oncology"], ["Hospitals"], 4, 5, True, [], {}
            ),
            Representative(
                "R002", "Rahul", "Mumbai", ["Cardiology"], ["Clinics"], 0, 5, False, [], {}
            ),
        ]
        self.detector = ConflictDetector()

    def test_detects_all_conflict_types(self):
        leads = [
            Lead("L001", "Hospital A", "Bengaluru", "Neurology", "Hospitals", "High", assigned_rep_id="R002"),
            Lead("L002", "Hospital B", "Bengaluru", "Oncology", "Hospitals", "Medium"),
        ]
        proposed = [
            {"lead_id": "L002", "representative_id": "R001"},
            {"lead_id": "L002", "representative_id": "R001"},  # duplicate assignment + capacity violation
        ]

        report = self.detector.detect_conflicts(leads, self.reps, proposed_assignments=proposed)
        types = report["counts_by_type"]

        self.assertTrue(report["has_critical_conflicts"])
        self.assertIn("unavailable_representative", types)
        self.assertIn("territory_mismatch", types)
        self.assertIn("specialization_mismatch", types)
        self.assertIn("duplicate_assignment", types)
        self.assertIn("capacity_violation", types)
        self.assertIn("workload_imbalance", types)

    def test_balanced_clean_assignment_has_zero_conflicts(self):
        reps = [
            Representative("R001", "Ananya", "Bengaluru", ["Oncology"], ["Hospitals"], 2, 5, True, [], {}),
            Representative("R002", "Priya", "Bengaluru", ["Oncology"], ["Hospitals"], 2, 5, True, [], {}),
        ]
        leads = [
            Lead("L010", "Hospital X", "Bengaluru", "Oncology", "Hospitals", "High", assigned_rep_id="R001"),
            Lead("L011", "Hospital Y", "Bengaluru", "Oncology", "Hospitals", "High", assigned_rep_id="R002"),
        ]
        report = self.detector.detect_conflicts(leads, reps)
        self.assertEqual(report["total_conflicts"], 0)
        self.assertFalse(report["has_critical_conflicts"])
        self.assertEqual(report["fairness_metrics"]["jain_fairness_index"], 1.0)


if __name__ == "__main__":
    unittest.main()
