"""Unit tests for opportunity analytics, rep performance, pipeline ageing, and scenario simulation."""

import os
import sys
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from member4_assignment_analytics.analytics import OpportunityAnalytics
from member4_assignment_analytics.leads import Lead
from member4_assignment_analytics.representatives import Representative
from member4_assignment_analytics.simulation import ScenarioSimulator, SimulationScenario


class TestOpportunityAnalyticsAndSimulation(unittest.TestCase):
    """Tests analytics accuracy, rep performance, pipeline ageing, and non-mutating simulation."""

    def setUp(self):
        self.reps = [
            Representative(
                "R001",
                "Ananya",
                "Bengaluru",
                ["Oncology"],
                ["Hospitals"],
                2,
                5,
                True,
                ["ORG-1"],
                {"conversion_rate": 40.0, "sales": 85, "avg_response_hours": 2.1},
            ),
            Representative(
                "R002",
                "Rahul",
                "Bengaluru",
                ["Cardiology", "Oncology"],
                ["Hospitals"],
                4,
                5,
                True,
                [],
                {"sales": 78},
            ),
            Representative(
                "R003",
                "Priya",
                "Mumbai",
                ["Diagnostics"],
                ["Clinics"],
                1,
                4,
                True,
                [],
                {},
            ),
        ]
        self.leads = [
            Lead(
                "L001",
                "Hospital A",
                "Bengaluru",
                "Oncology",
                "Hospitals",
                "High",
                customer_id="ORG-1",
                assigned_rep_id="R001",
            ),
            Lead("L002", "Hospital B", "Bengaluru", "Oncology", "Hospitals", "High"),
            Lead("L003", "Clinic C", "Mumbai", "Diagnostics", "Clinics", "Medium"),
            Lead("L004", "Hospital D", "Chennai", "Cardiology", "Hospitals", "High"),
        ]
        self.opportunities = [
            {
                "id": "OPP-101",
                "leadId": "L001",
                "organizationName": "Hospital A",
                "stage": "Negotiation",
                "estimatedValueLakhs": 85.0,
                "daysInStage": 16,  # Stalled (>= 14 days)
                "assignedRepId": "R001",
            },
            {
                "id": "OPP-102",
                "leadId": "L002",
                "organizationName": "Hospital B",
                "stage": "Contacted",
                "estimatedValueLakhs": 40.0,
                "daysInStage": 2,
                "assignedRepId": "R002",
            },
            {
                "id": "OPP-103",
                "leadId": "L003",
                "organizationName": "Clinic C",
                "stage": "Meeting Scheduled",
                "estimatedValueLakhs": 30.0,
                "daysInStage": 6,
                "assignedRepId": "R003",
            },
            {
                "id": "OPP-104",
                "leadId": "L005",
                "organizationName": "Care Diagnostics",
                "stage": "Qualified",
                "estimatedValueLakhs": 25.0,
                "daysInStage": 10,
                "assignedRepId": "R003",
            },
            {
                "id": "OPP-105",
                "leadId": "L006",
                "organizationName": "MedPlus",
                "stage": "Won",
                "estimatedValueLakhs": 50.0,
                "daysInStage": 20,  # Closed Won is NOT stalled
                "assignedRepId": "R001",
            },
            {
                "id": "OPP-106",
                "leadId": "L007",
                "organizationName": "City Pharma",
                "stage": "Lost",
                "estimatedValueLakhs": 15.0,
                "daysInStage": 18,  # Lost excluded from active pipeline value and stalled
                "assignedRepId": "R002",
            },
        ]

    def test_analytics_without_outcome_data_withholds_conversion_rate(self):
        analytics = OpportunityAnalytics()
        report = analytics.generate_report(self.leads, self.reps)

        self.assertEqual(report["summary"]["total_leads"], 4)
        self.assertEqual(report["summary"]["assigned_leads"], 1)
        self.assertEqual(report["summary"]["unassigned_leads"], 3)
        self.assertEqual(report["leads_by_territory"]["Bengaluru"], 2)
        self.assertEqual(report["leads_by_priority"]["High"], 3)
        self.assertFalse(report["conversion_metrics"]["available"])
        self.assertIsNone(report["conversion_metrics"]["conversion_rate_pct"])
        self.assertFalse(report["opportunity_pipeline"]["available"])
        self.assertGreater(report["risk_indicators"]["total_risk_flags"], 0)

        # Representative performance analytics checks missing vs present history honestly
        perf_by_rep = {item["representative_id"]: item for item in report["representative_performance"]}
        self.assertTrue(perf_by_rep["R001"]["has_performance_history"])
        self.assertEqual(perf_by_rep["R001"]["reported_conversion_rate_pct"], 40.0)
        self.assertEqual(perf_by_rep["R001"]["reported_avg_response_hours"], 2.1)
        self.assertIsNotNone(perf_by_rep["R001"]["average_match_score"])
        self.assertFalse(perf_by_rep["R003"]["has_performance_history"])
        self.assertIsNone(perf_by_rep["R003"]["reported_conversion_rate_pct"])
        self.assertIsNone(perf_by_rep["R003"]["average_match_score"])

    def test_analytics_computes_conversion_and_opportunity_pipeline_when_present(self):
        self.leads[0].update(outcome="Won", assignment_status="Converted")
        self.leads[1].update(outcome="Lost", assignment_status="Lost")
        report = OpportunityAnalytics().generate_report(
            self.leads, self.reps, opportunities=self.opportunities
        )

        self.assertTrue(report["conversion_metrics"]["available"])
        self.assertEqual(report["conversion_metrics"]["outcomes_recorded"], 2)
        self.assertEqual(report["conversion_metrics"]["converted_count"], 1)
        self.assertEqual(report["conversion_metrics"]["conversion_rate_pct"], 50.0)

        pipe = report["opportunity_pipeline"]
        self.assertTrue(pipe["available"])
        self.assertEqual(pipe["total_opportunities"], 6)
        self.assertEqual(pipe["active_pipeline_count"], 5)  # excludes Lost
        self.assertEqual(pipe["won_count"], 1)
        self.assertEqual(pipe["lost_count"], 1)
        self.assertEqual(pipe["total_active_pipeline_value"], 230.0)
        self.assertEqual(pipe["stalled_count"], 1)
        self.assertEqual(pipe["stalled_opportunities"][0]["opportunity_id"], "OPP-101")

        buckets = {b["bucket"]: b["count"] for b in pipe["ageing_buckets"]}
        self.assertEqual(buckets["0–3 Days"], 1)
        self.assertEqual(buckets["4–7 Days"], 1)
        self.assertEqual(buckets["8–13 Days"], 1)
        self.assertEqual(buckets["14+ Days (Stalled)"], 1)

        risk_codes = {ind["code"] for ind in report["risk_indicators"]["indicators"]}
        self.assertIn("STALLED_OPPORTUNITIES", risk_codes)

    def test_scenario_simulation_workload_capacity_and_non_mutation(self):
        simulator = ScenarioSimulator()
        comparison = simulator.compare_scenarios(
            self.leads,
            self.reps,
            scenarios=[
                SimulationScenario(name="Baseline Greedy", strategy="greedy"),
                SimulationScenario(name="Global Optimized", strategy="optimized"),
                SimulationScenario(
                    name="Workload Override + Capacity Boost",
                    strategy="balanced_capacity",
                    availability_overrides={"R002": False},
                    capacity_overrides={"R001": 8},
                    workload_overrides={"R001": 1},
                ),
                SimulationScenario(
                    name="Workload Delta +1",
                    strategy="optimized",
                    workload_delta=1,
                ),
            ],
        )

        self.assertEqual(comparison["scenarios_compared"], 4)
        self.assertEqual(len(comparison["comparison_table"]), 4)
        wl_scenario = comparison["results"][2]
        self.assertEqual(wl_scenario["configuration"]["workload_overrides"], {"R001": 1})
        changes_by_rep = {
            row["representative_id"]: row
            for row in wl_scenario["fairness_comparison"]["rep_workload_changes"]
        }
        self.assertEqual(changes_by_rep["R001"]["before_workload"], 1)
        self.assertEqual(changes_by_rep["R001"]["after_workload"], 2)
        self.assertEqual(changes_by_rep["R001"]["workload_delta"], 1)

        # Verify original leads and reps are completely untouched
        self.assertEqual(self.leads[0].assigned_rep_id, "R001")
        self.assertFalse(self.leads[1].is_assigned())
        self.assertFalse(self.leads[2].is_assigned())
        self.assertEqual(self.reps[0].maximum_capacity, 5)
        self.assertEqual(self.reps[0].active_workload, 2)
        self.assertTrue(self.reps[1].availability)

    def test_simulation_rejects_impossible_workload_and_capacity_configs(self):
        simulator = ScenarioSimulator()
        with self.assertRaises(ValueError):
            simulator.run_scenario(
                self.leads,
                self.reps,
                SimulationScenario(name="Negative Workload", workload_overrides={"R001": -1}),
            )
        with self.assertRaises(ValueError):
            simulator.run_scenario(
                self.leads,
                self.reps,
                SimulationScenario(
                    name="Workload Exceeds Capacity",
                    workload_overrides={"R001": 10},
                ),
            )
        with self.assertRaises(ValueError):
            simulator.run_scenario(
                self.leads,
                self.reps,
                SimulationScenario(name="Zero Capacity", capacity_overrides={"R001": 0}),
            )


if __name__ == "__main__":
    unittest.main()
