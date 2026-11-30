"""Unit tests for frontend/upstream integration adapters."""

import os
import sys
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from member4_assignment_analytics.integration import (
    adapt_lead_payload,
    adapt_opportunity_payload,
    adapt_representative_payload,
    to_frontend_lead,
    to_frontend_representative,
)


class TestIntegrationAdapters(unittest.TestCase):
    """Tests compatibility with PharmaLeadAI frontend TypeScript contracts."""

    def test_adapt_frontend_lead_and_round_trip(self):
        frontend_lead = {
            "id": "LEAD-1001",
            "organizationId": "ORG-101",
            "organizationName": "ABC Multispecialty Hospital",
            "contactName": "Dr. Arvind Deshmukh",
            "contactEmail": "a.deshmukh@abcmultispecialty-demo.in",
            "entityType": "Multispecialty Hospital",
            "therapeuticArea": "Oncology",
            "city": "Bengaluru",
            "territory": "Karnataka Metro (Bengaluru)",
            "leadSource": "Product Demo Request",
            "estimatedPotentialINR": 85,
            "qualificationScore": 92,
            "priority": "Hot",
            "assignedRepId": None,
            "status": "Qualified",
        }
        lead = adapt_lead_payload(frontend_lead)
        self.assertEqual(lead.lead_id, "LEAD-1001")
        self.assertEqual(lead.customer_name, "ABC Multispecialty Hospital")
        self.assertEqual(lead.product, "Oncology")
        self.assertEqual(lead.customer_type, "Multispecialty Hospital")
        self.assertEqual(lead.lead_source, "Product Demo Request")
        self.assertEqual(lead.assignment_status, "Unassigned")

        serialized = to_frontend_lead(lead)
        self.assertEqual(serialized["id"], "LEAD-1001")
        self.assertEqual(serialized["organizationName"], "ABC Multispecialty Hospital")
        self.assertEqual(serialized["therapeuticArea"], "Oncology")

    def test_adapt_frontend_representative_and_round_trip(self):
        frontend_rep = {
            "id": "REP-01",
            "name": "Ananya Rao",
            "primarySpecialty": "Oncology",
            "secondarySpecialties": ["Diagnostics"],
            "segmentFocus": ["Multispecialty Hospital", "Research Institution"],
            "territory": "Karnataka Metro (Bengaluru)",
            "activeLeads": 6,
            "maxCapacity": 12,
            "conversionRatePct": 38.5,
            "avgResponseHours": 2.1,
            "availability": "Available",
            "existingOrgIds": ["ORG-101", "ORG-108"],
        }
        rep = adapt_representative_payload(frontend_rep)
        self.assertEqual(rep.representative_id, "REP-01")
        self.assertEqual(rep.product_specialization, ["Oncology", "Diagnostics"])
        self.assertTrue(rep.availability)
        self.assertEqual(rep.performance_history["conversion_rate"], 38.5)

        serialized = to_frontend_representative(rep)
        self.assertEqual(serialized["id"], "REP-01")
        self.assertEqual(serialized["primarySpecialty"], "Oncology")
        self.assertEqual(serialized["secondarySpecialties"], ["Diagnostics"])
        self.assertEqual(serialized["availabilityLabel"], "Available")

    def test_adapt_opportunity_payload_and_validation(self):
        opp = adapt_opportunity_payload(
            {
                "id": "OPP-301",
                "leadId": "LEAD-1001",
                "organizationName": "ABC Hospital",
                "therapeuticArea": "Oncology",
                "estimatedValueLakhs": 85.0,
                "stage": "Negotiation",
                "daysInStage": 14,
                "assignedRepId": "REP-01",
            }
        )
        self.assertEqual(opp["opportunity_id"], "OPP-301")
        self.assertEqual(opp["estimated_value"], 85.0)
        self.assertEqual(opp["days_in_stage"], 14)

        with self.assertRaises(ValueError):
            adapt_opportunity_payload({"id": "OPP-302", "stage": "InvalidStage"})
        with self.assertRaises(ValueError):
            adapt_opportunity_payload({"id": "OPP-303", "daysInStage": -2})


if __name__ == "__main__":
    unittest.main()
