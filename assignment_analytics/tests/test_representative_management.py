"""Unit tests for Representative model and RepresentativeManager."""

import os
import sys
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from member4_assignment_analytics.representatives import (
    Representative,
    RepresentativeManager,
)


class TestRepresentativeManagement(unittest.TestCase):
    """Covers valid creation, invalid input rejection, updates, and duplicate IDs."""

    def test_valid_representative_creation_and_capacity_helpers(self):
        rep = Representative(
            representative_id="R001",
            name="Ananya Rao",
            territory="Bengaluru",
            product_specialization=["Oncology", "Diagnostics"],
            customer_segment_expertise=["Multispecialty Hospital"],
            active_workload=3,
            maximum_capacity=10,
            availability=True,
            previous_customer_relationships=["ORG-101"],
            performance_history={"conversion_rate": 38.5},
        )
        self.assertEqual(rep.representative_id, "R001")
        self.assertTrue(rep.has_capacity())
        self.assertEqual(rep.get_remaining_capacity(), 7)
        self.assertEqual(rep.get_capacity_utilization(), 30.0)
        self.assertTrue(rep.is_available_for_assignment())

    def test_invalid_representative_information_rejected(self):
        with self.assertRaises(ValueError):
            Representative("", "Ananya", "Bengaluru", [], [], 0, 5, True, [], {})
        with self.assertRaises(ValueError):
            Representative("R001", "", "Bengaluru", [], [], 0, 5, True, [], {})
        with self.assertRaises(ValueError):
            Representative("R001", "Ananya", "", [], [], 0, 5, True, [], {})
        with self.assertRaises(ValueError):
            Representative("R001", "Ananya", "Bengaluru", [], [], -1, 5, True, [], {})
        with self.assertRaises(ValueError):
            Representative("R001", "Ananya", "Bengaluru", [], [], 0, 0, True, [], {})
        with self.assertRaises(ValueError):
            Representative("R001", "Ananya", "Bengaluru", [], [], 6, 5, True, [], {})
        with self.assertRaises(ValueError):
            Representative("R001", "Ananya", "Bengaluru", [], [], 0, 5, "yes", [], {})

    def test_duplicate_representative_id_and_updates(self):
        manager = RepresentativeManager()
        rep1 = Representative("R001", "Ananya", "Bengaluru", ["Oncology"], [], 1, 5, True, [], {})
        rep_dup = Representative("R001", "Duplicate", "Mumbai", ["Cardiology"], [], 0, 4, True, [], {})

        self.assertTrue(manager.add_representative(rep1))
        self.assertFalse(manager.add_representative(rep_dup))
        with self.assertRaises(ValueError):
            manager.add_representative(rep_dup, raise_on_duplicate=True)

        self.assertEqual(len(manager.get_all_representatives()), 1)
        updated = manager.update_representative("R001", maximum_capacity=8, availability=False)
        self.assertEqual(updated.maximum_capacity, 8)
        self.assertFalse(updated.availability)
        self.assertEqual(len(manager.get_available_representatives()), 0)


if __name__ == "__main__":
    unittest.main()
