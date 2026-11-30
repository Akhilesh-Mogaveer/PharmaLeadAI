"""Unit and integration tests for DB-backed analytics, risk analysis, approvals, and current-vs-proposed simulation."""

import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from assignment_analytics.analytics import OpportunityRiskAnalyzer
from assignment_analytics.leads import Lead
from assignment_analytics.persistence import DatabaseStore
from assignment_analytics.representatives import Representative
from assignment_analytics.services import DashboardService
from assignment_analytics.simulation import ScenarioSimulator


class TestDatabasePersistenceAndRisk(unittest.TestCase):
    """Verifies SQLite DB-backed analytics, risk scoring, manager approvals, and allocation diffs."""

    def test_sqlite_persistence_across_service_restarts_and_external_db_writes(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            db_file = os.path.join(tmpdir, "test_pharmalead.db")
            svc1 = DashboardService(db_path=db_file)
            svc1.add_representative(
                {
                    "id": "REP-01",
                    "name": "Ananya Rao",
                    "territory": "Bengaluru",
                    "primarySpecialty": "Oncology",
                    "segmentFocus": ["Multispecialty Hospital"],
                    "activeLeads": 1,
                    "maxCapacity": 5,
                    "availability": "Available",
                    "conversionRatePct": 40.0,
                }
            )
            svc1.create_lead(
                {
                    "id": "LEAD-101",
                    "organizationName": "ABC Hospital",
                    "territory": "Bengaluru",
                    "therapeuticArea": "Oncology",
                    "entityType": "Multispecialty Hospital",
                    "priority": "Hot",
                    "qualificationScore": 90.0,
                    "estimatedPotentialINR": 75.0,
                }
            )
            svc1.approve_assignment("LEAD-101", representative_id="REP-01", actor="Meenakshi")
            svc1.add_opportunity(
                {
                    "id": "OPP-101",
                    "leadId": "LEAD-101",
                    "organizationName": "ABC Hospital",
                    "city": "Bengaluru",
                    "stage": "Negotiation",
                    "estimatedValueLakhs": 75.0,
                    "daysInStage": 15,
                    "assignedRepId": "REP-01",
                    "lastActivity": "2026-11-10",
                    "engagementHistory": [82, 54],
                }
            )
            svc1.add_task(
                {
                    "id": "TASK-1",
                    "title": "Contract follow-up",
                    "leadId": "LEAD-101",
                    "opportunityId": "OPP-101",
                    "assignedRepId": "REP-01",
                    "dueDate": "2026-11-20",
                    "status": "Overdue",
                }
            )
            svc1.db_store.close()

            # Re-open from disk in a fresh DashboardService instance
            svc2 = DashboardService(db_path=db_file)
            try:
                overview = svc2.get_analytics_overview(reference_date="2026-11-30")
                self.assertEqual(overview["data_source"], "sqlite_database")
                self.assertEqual(overview["summary"]["total_leads"], 1)
                self.assertEqual(overview["summary"]["assigned_leads"], 1)
                self.assertEqual(overview["lead_funnel"]["qualified_count"], 1)
                self.assertEqual(overview["opportunity_pipeline"]["open_pipeline_value"], 75.0)
                self.assertEqual(overview["opportunity_risk_analysis"]["high_or_critical_count"], 1)
                self.assertEqual(svc2.list_assignment_logs()["count"], 1)

                # Simulate an external process inserting a new Lead directly into SQLite
                direct_store = DatabaseStore(db_file)
                try:
                    direct_store.save_lead(
                        Lead(
                            "LEAD-102",
                            "External DB Clinic",
                            "Bengaluru",
                            "Oncology",
                            "Specialty Clinic",
                            "Medium",
                            qualification_score=70.0,
                        )
                    )
                finally:
                    direct_store.close()

                # Analytics queries actual DB records and reflects LEAD-102 immediately
                refreshed = svc2.get_analytics_overview(reference_date="2026-11-30")
                self.assertEqual(refreshed["summary"]["total_leads"], 2)
                self.assertEqual(refreshed["summary"]["unassigned_leads"], 1)
                self.assertEqual(refreshed["lead_funnel"]["conversion_rates_pct"]["capture_to_assigned"], 50.0)
            finally:
                svc2.db_store.close()

    def test_opportunity_risk_analyzer_drivers_and_missing_signal_safety(self):
        analyzer = OpportunityRiskAnalyzer()
        opportunities = [
            {
                "opportunity_id": "OPP-CRIT",
                "lead_id": "L1",
                "organization_name": "Critical Account",
                "stage": "Negotiation",
                "estimated_value": 90.0,
                "days_in_stage": 18,
                "last_activity_at": "2026-11-10",  # 20 days inactive vs 2026-11-30
                "engagement_history": [85, 50],  # 41.18% drop -> 30 pts
                "assigned_rep_id": "R1",
            },
            {
                "opportunity_id": "OPP-LOW",
                "lead_id": "L2",
                "organization_name": "Healthy Account",
                "stage": "Contacted",
                "estimated_value": 40.0,
                "days_in_stage": 2,
                "last_activity_at": "2026-11-29",
                "engagement_history": [60, 72],  # improving
                "assigned_rep_id": "R1",
            },
            {
                "opportunity_id": "OPP-NO-SIGNALS",
                "lead_id": "L3",
                "organization_name": "Minimal Record",
                "stage": "Qualified",
                "estimated_value": 20.0,
                "days_in_stage": 3,
                "assigned_rep_id": "R1",
            },
            {
                "opportunity_id": "OPP-WON",
                "lead_id": "L4",
                "organization_name": "Closed Won",
                "stage": "Won",
                "estimated_value": 100.0,
                "days_in_stage": 30,
            },
        ]
        tasks = [
            {
                "task_id": "T1",
                "opportunity_id": "OPP-CRIT",
                "lead_id": "L1",
                "due_date": "2026-11-15",
                "status": "Upcoming",  # Past due relative to 2026-11-30!
            },
            {
                "task_id": "T2",
                "opportunity_id": "OPP-LOW",
                "lead_id": "L2",
                "due_date": "2026-11-10",
                "status": "Completed",  # Completed tasks are not overdue
            },
        ]

        report = analyzer.analyze(
            opportunities,
            follow_up_tasks=tasks,
            reference_date="2026-11-30",
        )
        self.assertEqual(report["total_open_opportunities"], 3)  # excludes Won
        self.assertEqual(report["high_or_critical_count"], 1)
        self.assertEqual(report["high_risk_pipeline_value"], 90.0)
        self.assertEqual(report["driver_counts"]["overdue_followups"], 1)
        self.assertEqual(report["driver_counts"]["inactivity"], 1)
        self.assertEqual(report["driver_counts"]["declining_engagement"], 1)
        self.assertEqual(report["driver_counts"]["stalled_stage"], 1)

        by_id = {o["opportunity_id"]: o for o in report["opportunities"]}
        self.assertEqual(by_id["OPP-CRIT"]["risk_level"], "Critical")
        self.assertEqual(by_id["OPP-CRIT"]["risk_score"], 100)
        self.assertEqual(by_id["OPP-LOW"]["risk_level"], "Low")
        self.assertEqual(by_id["OPP-NO-SIGNALS"]["engagement_trend"], "Unavailable")
        self.assertIsNone(by_id["OPP-NO-SIGNALS"]["days_inactive"])

    def test_manager_approval_eligibility_override_escalation_and_rejection(self):
        svc = DashboardService()
        svc.add_representative(
            {
                "id": "R-BLR",
                "name": "Ananya",
                "territory": "Bengaluru",
                "primarySpecialty": "Oncology",
                "segmentFocus": ["Hospitals"],
                "activeLeads": 1,
                "maxCapacity": 5,
                "availability": True,
            }
        )
        svc.add_representative(
            {
                "id": "R-MUM",
                "name": "Priya",
                "territory": "Mumbai",
                "primarySpecialty": "Oncology",
                "segmentFocus": ["Hospitals"],
                "activeLeads": 1,
                "maxCapacity": 5,
                "availability": True,
            }
        )
        svc.create_lead(
            {
                "id": "L1",
                "customer_name": "Bengaluru Hospital",
                "territory": "Bengaluru",
                "product": "Oncology",
                "customer_type": "Hospitals",
                "priority": "High",
            }
        )
        svc.create_lead(
            {
                "id": "L2",
                "customer_name": "Delhi Hospital",
                "territory": "Delhi",
                "product": "Oncology",
                "customer_type": "Hospitals",
                "priority": "High",
            }
        )

        # Ineligible territory assignment rejected unless explicit override + reason given
        with self.assertRaises(ValueError):
            svc.approve_assignment("L1", representative_id="R-MUM")
        with self.assertRaises(ValueError):
            svc.approve_assignment("L1", representative_id="R-MUM", allow_override=True)

        override_res = svc.approve_assignment(
            "L1",
            representative_id="R-MUM",
            allow_override=True,
            override_reason="Strategic key account continuity approved by RSM.",
            actor="Meenakshi Iyer",
        )
        self.assertEqual(override_res["action_type"], "Human Override")
        self.assertFalse(override_res["eligibility_verified"])

        svc.reject_recommendation("L2", "None", "No Delhi rep active yet.", actor="Meenakshi Iyer")
        esc = svc.escalate_assignment("L2", "Territory capacity gap escalation.", actor="Meenakshi Iyer")
        self.assertEqual(esc["actionType"], "Escalated to Manager Queue")
        self.assertEqual(svc.get_lead("L2")["assignment_status"], "Escalated")
        self.assertEqual(svc.list_assignment_logs()["count"], 3)

    def test_scenario_simulator_current_vs_proposed_comparison(self):
        reps = [
            Representative("R1", "Ananya", "Bengaluru", ["Oncology"], ["Hospitals"], 2, 4, True, ["ORG-1"], {"sales": 85}),
            Representative("R2", "Rahul", "Bengaluru", ["Cardiology"], ["Hospitals"], 1, 4, True, [], {"sales": 80}),
        ]
        # Currently L1 (Cardiology) is suboptimally assigned to R1 (Oncology), and L2 (Oncology) is unassigned
        leads = [
            Lead("L1", "Heart Center", "Bengaluru", "Cardiology", "Hospitals", "High", assigned_rep_id="R1"),
            Lead("L2", "Cancer Center", "Bengaluru", "Oncology", "Hospitals", "High", customer_id="ORG-1"),
        ]
        sim = ScenarioSimulator()
        comparison = sim.compare_current_vs_proposed(
            leads, reps, strategy="optimized", reallocate_all=True
        )
        alloc = comparison["allocation_comparison"]
        self.assertEqual(alloc["current_allocation"]["assigned_count"], 1)
        self.assertEqual(alloc["proposed_allocation"]["assigned_count"], 2)
        self.assertGreater(alloc["deltas"]["total_score_delta"], 0.0)
        changes = {c["lead_id"]: c for c in alloc["lead_allocation_changes"]}
        self.assertEqual(changes["L1"]["change_type"], "reassigned")
        self.assertEqual(changes["L1"]["proposed_rep_id"], "R2")
        self.assertEqual(changes["L2"]["change_type"], "newly_assigned")
        self.assertEqual(changes["L2"]["proposed_rep_id"], "R1")
        # Original records strictly preserved
        self.assertEqual(leads[0].assigned_rep_id, "R1")
        self.assertIsNone(leads[1].assigned_rep_id)


if __name__ == "__main__":
    unittest.main()
