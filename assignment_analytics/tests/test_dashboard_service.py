"""Unit tests for DashboardService, frontend analytics compatibility, and FastAPI router."""

import json
import os
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from member4_assignment_analytics.services import (
    FASTAPI_AVAILABLE,
    DashboardService,
    create_member4_router,
)


class _FakeHTTPException(Exception):
    def __init__(self, status_code: int, detail: str) -> None:
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


class _FakeAPIRouter:
    def __init__(self, prefix: str = "", tags=None) -> None:
        self.prefix = prefix
        self.tags = tags or []
        self.routes = {}

    def _register(self, method: str, path: str):
        def decorator(fn):
            self.routes[(method, f"{self.prefix}{path}")] = fn
            return fn

        return decorator

    def get(self, path: str):
        return self._register("GET", path)

    def post(self, path: str):
        return self._register("POST", path)

    def put(self, path: str):
        return self._register("PUT", path)


class TestDashboardService(unittest.TestCase):
    """Tests dashboard service workflows, frontend compatibility, and API router."""

    def setUp(self):
        self.service = DashboardService()
        self.service.add_representative(
            {
                "representative_id": "R001",
                "name": "Ananya Rao",
                "territory": "Karnataka Metro (Bengaluru)",
                "product_specialization": ["Oncology", "Diagnostics"],
                "customer_segment_expertise": ["Multispecialty Hospital", "Research Institution"],
                "active_workload": 2,
                "maximum_capacity": 6,
                "availability": True,
                "previous_customer_relationships": ["ORG-101"],
                "performance_history": {"conversion_rate": 38.5, "avg_response_hours": 2.1},
            }
        )
        self.service.add_representative(
            {
                "id": "R002",
                "name": "Rahul Shetty",
                "territory": "Karnataka Metro (Bengaluru)",
                "primarySpecialty": "Cardiology",
                "segmentFocus": ["Multispecialty Hospital"],
                "activeLeads": 1,
                "maxCapacity": 5,
                "availability": "Available",
                "existingOrgIds": [],
                "conversionRatePct": 33.0,
            }
        )
        self.service.create_lead(
            {
                "lead_id": "LEAD-1001",
                "customer_id": "ORG-101",
                "customer_name": "ABC Multispecialty Hospital",
                "territory": "Karnataka Metro (Bengaluru)",
                "product": "Oncology",
                "customer_type": "Multispecialty Hospital",
                "priority": "Hot",
                "lead_source": "Product Demo Request",
                "estimated_value": 85.0,
                "qualification_score": 92.0,
            }
        )
        self.service.create_lead(
            {
                "id": "LEAD-1002",
                "organizationName": "HeartCare Center",
                "territory": "Karnataka Metro (Bengaluru)",
                "therapeuticArea": "Cardiology",
                "entityType": "Multispecialty Hospital",
                "priority": "Warm",
                "leadSource": "Institutional Tender Portal",
                "estimatedPotentialINR": 45.0,
                "qualificationScore": 74.0,
            }
        )
        self.service.add_opportunity(
            {
                "id": "OPP-301",
                "leadId": "LEAD-1001",
                "organizationName": "ABC Multispecialty Hospital",
                "stage": "Negotiation",
                "estimatedValueLakhs": 85.0,
                "daysInStage": 15,
                "assignedRepId": "R001",
            }
        )

    def test_recommend_approve_optimize_analytics_and_simulate(self):
        rec = self.service.recommend_assignments(
            "LEAD-1001",
            weights={
                "therapeuticSpecialization": 35,
                "customerSegmentExpertise": 20,
                "spareCapacity": 20,
                "previousRelationship": 15,
                "recentPerformance": 10,
            },
        )
        self.assertEqual(rec["recommended_rep_id"], "R001")
        self.assertEqual(rec["candidates"][0]["repId"], "R001")

        approved = self.service.approve_assignment("LEAD-1001", representative_id="R001")
        self.assertTrue(approved["assigned"])
        with self.assertRaises(ValueError):
            self.service.approve_assignment("LEAD-1001", representative_id="R002")

        opt_preview = self.service.optimize_assignments(commit=False)
        self.assertEqual(opt_preview["assigned_count"], 1)
        self.assertEqual(opt_preview["assignments"][0]["lead_id"], "LEAD-1002")
        self.assertEqual(opt_preview["assignments"][0]["representative_id"], "R002")

        overview = self.service.get_analytics_overview()
        self.assertEqual(overview["summary"]["total_leads"], 2)
        self.assertEqual(overview["summary"]["assigned_leads"], 1)
        self.assertFalse(overview["conversion_metrics"]["available"])
        self.assertIn("conflicts", overview)

        # Verify frontend-compatible analytics structures
        self.assertEqual(overview["kpis"]["totalPipelineLakhs"], 85.0)
        self.assertEqual(overview["kpis"]["meanQualificationScore"], 83)
        self.assertEqual(overview["kpis"]["stalledOpportunitiesCount"], 1)
        self.assertEqual(len(overview["funnelMetrics"]), 5)
        self.assertEqual(len(overview["repWorkloadData"]), 2)
        self.assertEqual(len(overview["conversionByEntity"]), 1)
        self.assertEqual(len(overview["conversionBySource"]), 2)
        self.assertEqual(len(overview["ageingBuckets"]), 4)
        self.assertEqual(len(overview["representativeLeaderboard"]), 2)
        self.assertFalse(overview["predictiveIntelligence"]["available"])

        sim = self.service.compare_scenarios(
            scenarios_payload=[
                {"name": "Default Optimized", "strategy": "optimized"},
                {
                    "name": "Workload Override Check",
                    "strategy": "balanced_capacity",
                    "workload_overrides": {"R002": 3},
                },
            ]
        )
        self.assertEqual(sim["scenarios_compared"], 2)
        self.assertFalse(self.service.lead_manager.get_lead("LEAD-1002").is_assigned())

        json.dumps(rec)
        json.dumps(approved)
        json.dumps(opt_preview)
        json.dumps(overview)
        json.dumps(sim)

    def test_router_endpoints_and_missing_fastapi_guard(self):
        if not FASTAPI_AVAILABLE:
            with self.assertRaises(ImportError):
                create_member4_router(self.service)

        with patch(
            "member4_assignment_analytics.services.api_router.FASTAPI_AVAILABLE", True
        ), patch(
            "member4_assignment_analytics.services.api_router.APIRouter", _FakeAPIRouter
        ), patch(
            "member4_assignment_analytics.services.api_router.HTTPException", _FakeHTTPException
        ):
            router = create_member4_router(self.service)
            expected_routes = [
                ("GET", "/api/leads"),
                ("POST", "/api/leads"),
                ("GET", "/api/leads/{lead_id}"),
                ("PUT", "/api/leads/{lead_id}"),
                ("GET", "/api/representatives"),
                ("POST", "/api/representatives"),
                ("GET", "/api/representatives/{representative_id}"),
                ("PUT", "/api/representatives/{representative_id}"),
                ("GET", "/api/opportunities"),
                ("POST", "/api/opportunities"),
                ("POST", "/api/assignments/recommend"),
                ("POST", "/api/assignments/{lead_id}/approve"),
                ("POST", "/api/assignments/batch"),
                ("POST", "/api/assignments/optimize"),
                ("POST", "/api/assignments/conflicts"),
                ("GET", "/api/analytics/overview"),
                ("POST", "/api/simulation/run"),
                ("POST", "/api/simulation/compare"),
            ]
            for route in expected_routes:
                self.assertIn(route, router.routes)

            leads_resp = router.routes[("GET", "/api/leads")]()
            self.assertEqual(leads_resp["count"], 2)

            opps_resp = router.routes[("GET", "/api/opportunities")]()
            self.assertEqual(opps_resp["count"], 1)

            rep_upd = router.routes[("PUT", "/api/representatives/{representative_id}")](
                "R002", {"maxCapacity": 8}
            )
            self.assertEqual(rep_upd["maximum_capacity"], 8)

            with self.assertRaises(_FakeHTTPException) as ctx:
                router.routes[("GET", "/api/leads/{lead_id}")]("MISSING")
            self.assertEqual(ctx.exception.status_code, 404)

            with self.assertRaises(_FakeHTTPException) as bad_req:
                router.routes[("POST", "/api/assignments/recommend")]({})
            self.assertEqual(bad_req.exception.status_code, 400)


if __name__ == "__main__":
    unittest.main()
