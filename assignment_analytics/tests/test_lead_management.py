"""Unit tests for Lead model and LeadManager."""

import os
import sys
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from member4_assignment_analytics.leads import Lead, LeadManager


class TestLeadModel(unittest.TestCase):
    """Tests validation, serialization, and assignment methods on Lead."""

    def test_basic_creation_and_defaults(self):
        lead = Lead(
            lead_id="L001",
            customer_name="ABC Hospital",
            territory="Bengaluru",
            product="Oncology",
            customer_type="Hospitals",
            priority="High",
        )
        self.assertEqual(lead.lead_id, "L001")
        self.assertEqual(lead.priority, "High")
        self.assertEqual(lead.assignment_status, "Unassigned")
        self.assertFalse(lead.is_assigned())

    def test_validation_rejects_invalid_inputs(self):
        with self.assertRaises(ValueError):
            Lead("", "Hospital", "Bengaluru", "Oncology", "Hospitals", "High")
        with self.assertRaises(ValueError):
            Lead("L002", "Hospital", "Bengaluru", "Oncology", "Hospitals", "Critical")
        with self.assertRaises(ValueError):
            Lead("L002", "Hospital", "Bengaluru", "Oncology", "Hospitals", "High", estimated_value=-5)
        with self.assertRaises(ValueError):
            Lead("L002", "Hospital", "Bengaluru", "Oncology", "Hospitals", "High", qualification_score=120)
        with self.assertRaises(ValueError):
            Lead("L002", "Hospital", "Bengaluru", "Oncology", "Hospitals", "High", assignment_status="Assigned")

    def test_assign_update_and_round_trip(self):
        lead = Lead(
            "L003", "Care Diagnostics", "Mumbai", "Diagnostics", "Diagnostic Laboratory", "hot",
            customer_id="ORG-10", estimated_value=42.5, qualification_score=88,
        )
        self.assertEqual(lead.priority, "Hot")
        lead.assign_to("R001")
        self.assertTrue(lead.is_assigned())
        self.assertEqual(lead.assigned_rep_id, "R001")
        self.assertEqual(lead.assignment_status, "Assigned")

        lead.update(priority="Warm", outcome="Won", assignment_status="Converted")
        self.assertEqual(lead.priority, "Warm")
        self.assertEqual(lead.outcome, "Won")

        restored = Lead.from_dict(lead.to_dict())
        self.assertEqual(restored.lead_id, lead.lead_id)
        self.assertEqual(restored.assigned_rep_id, "R001")
        self.assertEqual(restored.outcome, "Won")


class TestLeadManager(unittest.TestCase):
    """Tests LeadManager CRUD, filtering, and duplicate prevention."""

    def setUp(self):
        self.manager = LeadManager()
        self.lead1 = Lead("L001", "ABC Hospital", "Bengaluru", "Oncology", "Hospitals", "High")
        self.lead2 = Lead("L002", "City Lab", "Mumbai", "Diagnostics", "Clinics", "Medium")
        self.manager.add_lead(self.lead1)
        self.manager.add_lead(self.lead2)

    def test_duplicate_lead_id_prevented(self):
        duplicate = Lead("L001", "Other Hospital", "Delhi", "Cardiology", "Hospitals", "Low")
        with self.assertRaises(ValueError):
            self.manager.add_lead(duplicate)

    def test_retrieve_update_and_filter(self):
        self.assertEqual(self.manager.get_lead("L001").customer_name, "ABC Hospital")
        self.assertIsNone(self.manager.get_lead("L999"))

        self.manager.update_lead("L002", priority="High", notes="Urgent tender")
        self.assertEqual(self.manager.get_lead("L002").priority, "High")

        high_leads = self.manager.list_leads(priority="High")
        self.assertEqual(len(high_leads), 2)

        blr_leads = self.manager.list_leads(territory="Bengaluru")
        self.assertEqual([l.lead_id for l in blr_leads], ["L001"])

    def test_assignment_status_and_duplicate_assignment_prevention(self):
        self.manager.assign_lead("L001", "R001")
        with self.assertRaises(ValueError):
            self.manager.assign_lead("L001", "R002")

        summary = self.manager.get_status_summary()
        self.assertEqual(summary["total"], 2)
        self.assertEqual(summary["assigned"], 1)
        self.assertEqual(summary["unassigned"], 1)

        self.manager.unassign_lead("L001")
        self.assertEqual(len(self.manager.get_unassigned_leads()), 2)


if __name__ == "__main__":
    unittest.main()
