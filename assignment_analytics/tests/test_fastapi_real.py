"""Genuine FastAPI HTTP integration tests using FastAPI and TestClient."""

import os
import sys
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from member4_assignment_analytics.optimization import ORTOOLS_AVAILABLE
from member4_assignment_analytics.services import (
    FASTAPI_AVAILABLE,
    DashboardService,
    create_member4_router,
)

if FASTAPI_AVAILABLE:
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
else:
    FastAPI = None
    TestClient = None


@unittest.skipUnless(FASTAPI_AVAILABLE, "Real FastAPI package is not installed in this environment.")
class TestRealFastAPIRouter(unittest.TestCase):
    """Mounts Member 4 APIRouter onto a real FastAPI app and exercises HTTP endpoints via TestClient."""

    def setUp(self):
        self.service = DashboardService()
        app = FastAPI(title="PharmaLeadAI Member 4 Integration Test App")
        app.include_router(create_member4_router(self.service))
        self.client = TestClient(app)

        # Seed representatives and leads through the actual HTTP endpoints
        r1 = self.client.post(
            "/api/representatives",
            json={
                "representative_id": "REP-01",
                "name": "Ananya Rao",
                "territory": "Karnataka Metro (Bengaluru)",
                "product_specialization": ["Oncology", "Diagnostics"],
                "customer_segment_expertise": ["Multispecialty Hospital"],
                "active_workload": 2,
                "maximum_capacity": 6,
                "availability": True,
                "previous_customer_relationships": ["ORG-101"],
                "performance_history": {"conversion_rate": 38.5, "avg_response_hours": 2.1},
            },
        )
        self.assertEqual(r1.status_code, 200)

        r2 = self.client.post(
            "/api/representatives",
            json={
                "id": "REP-02",
                "name": "Rahul Shetty",
                "territory": "Karnataka Metro (Bengaluru)",
                "primarySpecialty": "Cardiology",
                "segmentFocus": ["Multispecialty Hospital"],
                "activeLeads": 1,
                "maxCapacity": 5,
                "availability": "Available",
                "existingOrgIds": [],
                "conversionRatePct": 33.0,
            },
        )
        self.assertEqual(r2.status_code, 200)

        l1 = self.client.post(
            "/api/leads",
            json={
                "id": "LEAD-1001",
                "organizationId": "ORG-101",
                "organizationName": "ABC Multispecialty Hospital",
                "territory": "Karnataka Metro (Bengaluru)",
                "therapeuticArea": "Oncology",
                "entityType": "Multispecialty Hospital",
                "priority": "Hot",
                "leadSource": "Product Demo Request",
                "estimatedPotentialINR": 85.0,
                "qualificationScore": 92.0,
            },
        )
        self.assertEqual(l1.status_code, 200)

        l2 = self.client.post(
            "/api/leads",
            json={
                "lead_id": "LEAD-1002",
                "customer_name": "HeartCare Center",
                "territory": "Karnataka Metro (Bengaluru)",
                "product": "Cardiology",
                "customer_type": "Multispecialty Hospital",
                "priority": "Warm",
                "lead_source": "Institutional Tender Portal",
                "estimated_value": 45.0,
                "qualification_score": 74.0,
            },
        )
        self.assertEqual(l2.status_code, 200)

        opp = self.client.post(
            "/api/opportunities",
            json={
                "id": "OPP-301",
                "leadId": "LEAD-1001",
                "organizationName": "ABC Multispecialty Hospital",
                "stage": "Negotiation",
                "estimatedValueLakhs": 85.0,
                "daysInStage": 16,
                "assignedRepId": "REP-01",
            },
        )
        self.assertEqual(opp.status_code, 200)

    def test_crud_get_post_put_and_error_status_codes(self):
        # OpenAPI schema check
        openapi = self.client.get("/openapi.json")
        self.assertEqual(openapi.status_code, 200)
        paths = openapi.json()["paths"]
        self.assertIn("/api/leads", paths)
        self.assertIn("/api/analytics/overview", paths)
        self.assertIn("/api/assignments/optimize", paths)

        # GET collections and single items
        reps_list = self.client.get("/api/representatives")
        self.assertEqual(reps_list.status_code, 200)
        self.assertEqual(reps_list.json()["count"], 2)

        rep_detail = self.client.get("/api/representatives/REP-01")
        self.assertEqual(rep_detail.status_code, 200)
        self.assertEqual(rep_detail.json()["name"], "Ananya Rao")

        leads_filtered = self.client.get("/api/leads", params={"priority": "Hot"})
        self.assertEqual(leads_filtered.status_code, 200)
        self.assertEqual(leads_filtered.json()["count"], 1)

        lead_detail = self.client.get("/api/leads/LEAD-1001")
        self.assertEqual(lead_detail.status_code, 200)
        self.assertEqual(lead_detail.json()["organizationName"], "ABC Multispecialty Hospital")

        # PUT updates
        rep_put = self.client.put("/api/representatives/REP-02", json={"maxCapacity": 7})
        self.assertEqual(rep_put.status_code, 200)
        self.assertEqual(rep_put.json()["maximum_capacity"], 7)

        lead_put = self.client.put("/api/leads/LEAD-1002", json={"notes": "Updated via API"})
        self.assertEqual(lead_put.status_code, 200)
        self.assertEqual(lead_put.json()["notes"], "Updated via API")

        # GET opportunities
        opps = self.client.get("/api/opportunities")
        self.assertEqual(opps.status_code, 200)
        self.assertEqual(opps.json()["count"], 1)

        # 404 missing records
        self.assertEqual(self.client.get("/api/leads/MISSING").status_code, 404)
        self.assertEqual(self.client.get("/api/representatives/MISSING").status_code, 404)
        self.assertEqual(self.client.put("/api/leads/MISSING", json={"notes": "x"}).status_code, 404)
        self.assertEqual(
            self.client.put("/api/representatives/MISSING", json={"maxCapacity": 5}).status_code, 404
        )

        # 400 / 422 invalid & duplicate payloads
        self.assertEqual(
            self.client.post(
                "/api/leads",
                json={
                    "lead_id": "LEAD-1001",
                    "customer_name": "Duplicate",
                    "territory": "Bengaluru",
                    "product": "Oncology",
                    "customer_type": "Hospital",
                    "priority": "High",
                },
            ).status_code,
            400,
        )
        self.assertEqual(
            self.client.post("/api/opportunities", json={"id": "OPP-302", "stage": "BadStage"}).status_code,
            400,
        )
        self.assertEqual(
            self.client.post("/api/representatives", json={"id": "REP-01", "name": "Dup", "territory": "X", "maxCapacity": 5}).status_code,
            400,
        )
        # Wrong type / missing JSON body yields 422 from FastAPI validation
        self.assertEqual(self.client.post("/api/leads", json="not-a-dict").status_code, 422)

    def test_assignment_optimization_conflicts_analytics_and_simulation_endpoints(self):
        # Recommend & approve
        rec = self.client.post("/api/assignments/recommend", json={"lead_id": "LEAD-1001"})
        self.assertEqual(rec.status_code, 200)
        rec_body = rec.json()
        self.assertEqual(rec_body["recommended_rep_id"], "REP-01")
        self.assertEqual(rec_body["candidates"][0]["repId"], "REP-01")

        self.assertEqual(self.client.post("/api/assignments/recommend", json={}).status_code, 400)
        self.assertEqual(
            self.client.post("/api/assignments/recommend", json={"lead_id": "UNKNOWN"}).status_code,
            404,
        )

        approve = self.client.post(
            "/api/assignments/LEAD-1001/approve",
            json={"representative_id": "REP-01"},
        )
        self.assertEqual(approve.status_code, 200)
        self.assertTrue(approve.json()["assigned"])

        # Duplicate approval blocked with 400
        dup_approve = self.client.post(
            "/api/assignments/LEAD-1001/approve",
            json={"representative_id": "REP-02"},
        )
        self.assertEqual(dup_approve.status_code, 400)

        # Batch assignment (dry run)
        batch = self.client.post("/api/assignments/batch", json={"commit": False})
        self.assertEqual(batch.status_code, 200)
        self.assertEqual(batch.json()["assigned_count"], 1)

        # Optimize endpoint (real OR-Tools when installed, plus fallback)
        opt_real = self.client.post("/api/assignments/optimize", json={"commit": False})
        self.assertEqual(opt_real.status_code, 200)
        opt_json = opt_real.json()
        self.assertEqual(opt_json["assigned_count"], 1)
        if ORTOOLS_AVAILABLE:
            self.assertEqual(opt_json["solver_used"], "ortools_cp_sat")

        opt_fallback = self.client.post(
            "/api/assignments/optimize",
            json={"commit": False, "force_fallback": True},
        )
        self.assertEqual(opt_fallback.status_code, 200)
        self.assertEqual(opt_fallback.json()["solver_used"], "fallback_max_weight_bipartite")

        # Conflicts endpoint
        conflicts = self.client.post(
            "/api/assignments/conflicts",
            json={"proposed_assignments": [{"lead_id": "LEAD-1002", "representative_id": "UNKNOWN"}]},
        )
        self.assertEqual(conflicts.status_code, 200)
        self.assertTrue(conflicts.json()["has_critical_conflicts"])

        # Analytics overview endpoint + frontend compatibility
        overview = self.client.get("/api/analytics/overview")
        self.assertEqual(overview.status_code, 200)
        ov = overview.json()
        self.assertEqual(ov["summary"]["total_leads"], 2)
        self.assertEqual(ov["kpis"]["totalPipelineLakhs"], 85.0)
        self.assertEqual(ov["kpis"]["stalledOpportunitiesCount"], 1)
        self.assertIn("funnelMetrics", ov)
        self.assertIn("repWorkloadData", ov)
        self.assertIn("ageingBuckets", ov)
        self.assertIn("representativeLeaderboard", ov)
        self.assertFalse(ov["predictiveIntelligence"]["available"])

        # Simulation endpoints + original data preservation check
        sim_run = self.client.post(
            "/api/simulation/run",
            json={
                "name": "Workload & Capacity Simulation",
                "strategy": "optimized",
                "workload_overrides": {"REP-02": 3},
                "capacity_overrides": {"REP-02": 6},
            },
        )
        self.assertEqual(sim_run.status_code, 200)
        self.assertEqual(sim_run.json()["summary"]["assigned_leads_count"], 1)

        bad_sim = self.client.post(
            "/api/simulation/run",
            json={"name": "Invalid", "workload_overrides": {"REP-02": -2}},
        )
        self.assertEqual(bad_sim.status_code, 400)

        sim_compare = self.client.post("/api/simulation/compare", json={})
        self.assertEqual(sim_compare.status_code, 200)
        self.assertEqual(sim_compare.json()["scenarios_compared"], 3)

        # Verify LEAD-1002 is still unassigned and REP-02 still has original workload=1
        self.assertIsNone(self.client.get("/api/leads/LEAD-1002").json()["assigned_rep_id"])
        self.assertEqual(self.client.get("/api/representatives/REP-02").json()["active_workload"], 1)


if __name__ == "__main__":
    unittest.main()
