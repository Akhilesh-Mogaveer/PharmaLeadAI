"""End-to-end integration tests across all Member 4 modules and demonstration workflow."""

import json
import os
import sys
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from member4_assignment_analytics import (
    ConflictDetector,
    DashboardService,
    Lead,
    LeadManager,
    Representative,
    RepresentativeManager,
)
from member4_assignment_analytics.demo.run_demo import run_demonstration


class TestMember4EndToEnd(unittest.TestCase):
    """Verifies cross-module workflows, boundary cases, and demo repeatability."""

    def test_empty_datasets_are_handled_gracefully(self):
        service = DashboardService()
        overview = service.get_analytics_overview()
        self.assertEqual(overview["summary"]["total_leads"], 0)
        self.assertEqual(overview["summary"]["assignment_rate_pct"], 0.0)
        self.assertEqual(overview["matching_score_analysis"]["sample_size"], 0)
        self.assertIsNone(overview["matching_score_analysis"]["average_score"])
        self.assertFalse(overview["conversion_metrics"]["available"])
        self.assertEqual(overview["conflicts"]["total_conflicts"], 0)

        opt = service.optimize_assignments()
        self.assertEqual(opt["assigned_count"], 0)
        self.assertEqual(opt["unassigned_count"], 0)

    def test_full_pipeline_from_managers_to_analytics_and_simulation(self):
        rep_mgr = RepresentativeManager()
        rep_mgr.add_representative(
            Representative(
                "R101",
                "Ananya",
                "Bengaluru",
                ["Oncology"],
                ["Multispecialty Hospital"],
                1,
                3,
                True,
                ["ORG-1"],
                {"conversion_rate": 42},
            )
        )
        rep_mgr.add_representative(
            Representative(
                "R102",
                "Vikram",
                "Bengaluru",
                ["Cardiology"],
                ["Multispecialty Hospital"],
                1,
                3,
                True,
                [],
                {"conversion_rate": 35},
            )
        )

        lead_mgr = LeadManager()
        lead_mgr.add_lead(
            Lead(
                "L101",
                "Apollo Oncology",
                "Bengaluru",
                "Oncology",
                "Multispecialty Hospital",
                "Hot",
                customer_id="ORG-1",
                lead_source="Product Demo Request",
            )
        )
        lead_mgr.add_lead(
            Lead(
                "L102",
                "Fortis Heart",
                "Bengaluru",
                "Cardiology",
                "Multispecialty Hospital",
                "High",
                lead_source="Institutional Tender Portal",
            )
        )
        lead_mgr.add_lead(
            Lead(
                "L103",
                "Delhi Neuro",
                "Delhi",
                "Neurology",
                "Multispecialty Hospital",
                "Low",
                lead_source="Website Technical Inquiry",
            )
        )

        service = DashboardService(lead_manager=lead_mgr, representative_manager=rep_mgr)

        # Simulate before committing
        sim_report = service.simulate_scenario(
            {
                "name": "Cross-Territory Enabled",
                "strategy": "optimized",
                "strict_territory": False,
            }
        )
        self.assertEqual(sim_report["summary"]["assigned_leads_count"], 3)
        self.assertEqual(len(lead_mgr.get_unassigned_leads()), 3)

        # Optimize and commit with strict territory
        opt_result = service.optimize_assignments(commit=True)
        self.assertEqual(opt_result["assigned_count"], 2)
        self.assertEqual(opt_result["unassigned_count"], 1)
        self.assertEqual(opt_result["unassigned"][0]["lead_id"], "L103")

        # Analytics reflects committed assignments and territory gap risk for Delhi
        analytics = service.get_analytics_overview()
        self.assertEqual(analytics["summary"]["assigned_leads"], 2)
        self.assertEqual(analytics["summary"]["unassigned_leads"], 1)
        self.assertEqual(analytics["matching_score_analysis"]["sample_size"], 2)
        risk_codes = {ind["code"] for ind in analytics["risk_indicators"]["indicators"]}
        self.assertIn("TERRITORY_COVERAGE_GAP", risk_codes)

        # Conflict check shows zero conflicts for the two strict-territory assignments
        conflicts = ConflictDetector().detect_conflicts(
            lead_mgr.get_all_leads(), rep_mgr.get_all_representatives()
        )
        self.assertEqual(conflicts["total_conflicts"], 0)

    def test_demonstration_workflow_runs_cleanly(self):
        result = run_demonstration(verbose=False)
        self.assertEqual(result["dataset"]["sample_reps_count"], 4)
        self.assertEqual(result["dataset"]["sample_leads_count"], 4)
        self.assertEqual(result["dataset"]["sample_opportunities_count"], 2)
        self.assertEqual(result["step6_optimization_result"]["assigned_count"], 2)
        self.assertEqual(result["step6_optimization_result"]["unassigned_count"], 1)
        overview = result["step7_analytics_overview"]
        self.assertEqual(overview["summary"]["total_leads"], 4)
        self.assertEqual(overview["opportunity_pipeline"]["total_opportunities"], 2)
        self.assertEqual(overview["opportunity_pipeline"]["stalled_count"], 1)
        self.assertEqual(len(overview["representative_performance"]), 4)
        self.assertEqual(result["step8_scenario_comparison"]["scenarios_compared"], 3)
        json.dumps(result)


if __name__ == "__main__":
    unittest.main()
