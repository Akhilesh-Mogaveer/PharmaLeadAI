"""Repeatable hackathon demonstration for PharmaLeadAI Assignment & Analytics.

Uses clearly labelled synthetic sample data persisted in an in-memory SQLite database
to showcase:
1. Representative profiles
2. Incoming leads, sample opportunity pipeline & follow-up tasks
3. Intelligent single-lead assignment & ranking
4. Manager approval, eligibility checks & decision audit logs
5. Fairness and conflict detection
6. OR-Tools / fallback multi-lead optimization
7. Pipeline, funnel, rep performance & opportunity risk analytics (overdue, inactivity, declining engagement)
8. Non-mutating Sales Scenario Simulator comparing current vs proposed lead allocation
9. Dashboard-ready JSON output

Run from repository root:
    python -m assignment_analytics.demo.run_demo
"""

import json
from typing import Any, Dict, Tuple

from ..services.dashboard_service import DashboardService


def build_sample_dataset() -> Tuple[DashboardService, Dict[str, Any]]:
    """Build a clearly labelled synthetic PharmaLeadAI demo dataset backed by SQLite."""
    service = DashboardService(db_path=":memory:")

    sample_reps = [
        {
            "id": "REP-01",
            "name": "Ananya Rao",
            "territory": "Karnataka Metro (Bengaluru)",
            "primarySpecialty": "Oncology",
            "secondarySpecialties": ["Diagnostics"],
            "segmentFocus": ["Multispecialty Hospital", "Research Institution"],
            "activeLeads": 4,
            "maxCapacity": 8,
            "availability": "Available",
            "existingOrgIds": ["ORG-101"],
            "conversionRatePct": 38.5,
            "avgResponseHours": 2.1,
        },
        {
            "id": "REP-02",
            "name": "Rahul Shetty",
            "territory": "Karnataka Metro (Bengaluru)",
            "primarySpecialty": "Cardiology",
            "secondarySpecialties": ["Oncology"],
            "segmentFocus": ["Multispecialty Hospital", "Specialty Clinic"],
            "activeLeads": 6,
            "maxCapacity": 8,
            "availability": "Available",
            "existingOrgIds": ["ORG-102"],
            "conversionRatePct": 33.0,
            "avgResponseHours": 3.4,
        },
        {
            "id": "REP-03",
            "name": "Priya Nair",
            "territory": "Western Metro (Mumbai)",
            "primarySpecialty": "Diagnostics",
            "secondarySpecialties": ["Vaccines"],
            "segmentFocus": ["Diagnostic Laboratory", "Multispecialty Hospital"],
            "activeLeads": 3,
            "maxCapacity": 6,
            "availability": "Available",
            "existingOrgIds": [],
            "conversionRatePct": 35.2,
            "avgResponseHours": 2.8,
        },
        {
            "id": "REP-04",
            "name": "Vikram Kulkarni",
            "territory": "Deccan Cluster (Hyderabad)",
            "primarySpecialty": "Neurology",
            "secondarySpecialties": [],
            "segmentFocus": ["Multispecialty Hospital"],
            "activeLeads": 2,
            "maxCapacity": 6,
            "availability": "On Leave",
            "existingOrgIds": [],
            "conversionRatePct": 29.0,
            "avgResponseHours": 4.2,
        },
    ]

    sample_leads = [
        {
            "id": "LEAD-DEMO-101",
            "organizationId": "ORG-101",
            "organizationName": "[SAMPLE] ABC Multispecialty Hospital",
            "territory": "Karnataka Metro (Bengaluru)",
            "therapeuticArea": "Oncology",
            "entityType": "Multispecialty Hospital",
            "priority": "Hot",
            "leadSource": "Product Demo Request",
            "estimatedPotentialINR": 85.0,
            "qualificationScore": 92.0,
        },
        {
            "id": "LEAD-DEMO-102",
            "organizationId": "ORG-109",
            "organizationName": "[SAMPLE] Narayana Cardiac Institute",
            "territory": "Karnataka Metro (Bengaluru)",
            "therapeuticArea": "Cardiology",
            "entityType": "Multispecialty Hospital",
            "priority": "High",
            "leadSource": "Institutional Tender Portal",
            "estimatedPotentialINR": 60.0,
            "qualificationScore": 84.0,
        },
        {
            "id": "LEAD-DEMO-103",
            "organizationId": "ORG-205",
            "organizationName": "[SAMPLE] MetroPath Diagnostics Mumbai",
            "territory": "Western Metro (Mumbai)",
            "therapeuticArea": "Diagnostics",
            "entityType": "Diagnostic Laboratory",
            "priority": "Warm",
            "leadSource": "Medical Congress",
            "estimatedPotentialINR": 40.0,
            "qualificationScore": 76.0,
        },
        {
            "id": "LEAD-DEMO-104",
            "organizationId": "ORG-301",
            "organizationName": "[SAMPLE] Deccan Neuro Center",
            "territory": "Deccan Cluster (Hyderabad)",
            "therapeuticArea": "Neurology",
            "entityType": "Multispecialty Hospital",
            "priority": "High",
            "leadSource": "Website Technical Inquiry",
            "estimatedPotentialINR": 52.0,
            "qualificationScore": 79.0,
        },
    ]

    sample_opportunities = [
        {
            "id": "OPP-DEMO-201",
            "leadId": "LEAD-DEMO-101",
            "organizationName": "[SAMPLE] ABC Multispecialty Hospital",
            "city": "Bengaluru",
            "stage": "Negotiation",
            "estimatedValueLakhs": 85.0,
            "daysInStage": 16,
            "lastActivity": "2026-11-12",
            "engagementHistory": [82, 54],
            "assignedRepId": "REP-01",
        },
        {
            "id": "OPP-DEMO-202",
            "leadId": "LEAD-DEMO-102",
            "organizationName": "[SAMPLE] Narayana Cardiac Institute",
            "city": "Bengaluru",
            "stage": "Contacted",
            "estimatedValueLakhs": 60.0,
            "daysInStage": 3,
            "lastActivity": "2026-11-28",
            "engagementHistory": [65, 72],
            "assignedRepId": "REP-02",
        },
    ]

    sample_tasks = [
        {
            "id": "TASK-DEMO-301",
            "title": "[SAMPLE] Follow up on Oncology NGS contract terms",
            "leadId": "LEAD-DEMO-101",
            "opportunityId": "OPP-DEMO-201",
            "assignedRepId": "REP-01",
            "dueDate": "2026-11-20",
            "status": "Overdue",
        }
    ]

    for rep in sample_reps:
        service.add_representative(rep)
    for lead in sample_leads:
        service.create_lead(lead)
    for opp in sample_opportunities:
        service.add_opportunity(opp)
    for task in sample_tasks:
        service.add_task(task)

    return service, {
        "sample_reps_count": len(sample_reps),
        "sample_leads_count": len(sample_leads),
        "sample_opportunities_count": len(sample_opportunities),
        "sample_tasks_count": len(sample_tasks),
    }


def run_demonstration(verbose: bool = True) -> Dict[str, Any]:
    """Execute the full demonstration workflow and return structured results."""
    service, meta = build_sample_dataset()

    reps_payload = service.list_representatives()
    leads_payload = service.list_leads()

    # Recommend & approve single high-priority lead
    recommendation = service.recommend_assignments("LEAD-DEMO-101")
    approved = service.approve_assignment(
        "LEAD-DEMO-101",
        representative_id=recommendation["recommended_rep_id"],
        actor="Meenakshi Iyer (Regional Sales Manager)",
    )

    # Conflict check on a deliberately problematic proposed assignment
    conflict_preview = service.get_conflict_report(
        proposed_assignments=[
            {"lead_id": "LEAD-DEMO-104", "representative_id": "REP-04"},  # On Leave rep
        ]
    )

    # Global optimization on remaining unassigned leads
    optimization_result = service.optimize_assignments(commit=True)

    # Pipeline, funnel, rep performance & opportunity risk analytics
    analytics_overview = service.get_analytics_overview(reference_date="2026-11-30")
    risk_report = service.get_opportunity_risk_report(reference_date="2026-11-30")

    # Non-mutating scenario simulation & current vs proposed allocation comparison
    simulation_comparison = service.compare_scenarios(
        scenarios_payload=[
            {"name": "Baseline Greedy", "strategy": "greedy", "include_already_assigned": True},
            {"name": "Global Optimized", "strategy": "optimized", "include_already_assigned": True},
            {
                "name": "Hyderabad Rep Returns + Workload Adjustment",
                "strategy": "balanced_capacity",
                "availability_overrides": {"REP-04": True},
                "workload_overrides": {"REP-02": 2},
                "include_already_assigned": True,
            },
        ]
    )
    current_vs_proposed = service.compare_current_vs_proposed(
        {"strategy": "optimized", "availability_overrides": {"REP-04": True}}
    )

    output = {
        "demo_notice": "Illustrative synthetic demonstration data stored in SQLite :memory: (no real customer records).",
        "dataset": meta,
        "representatives": reps_payload,
        "initial_leads": leads_payload,
        "step3_4_recommendation_and_approval": {
            "recommendation": recommendation,
            "approved_decision": approved,
            "decision_logs": service.list_assignment_logs(),
        },
        "step5_conflict_detection_preview": conflict_preview,
        "step6_optimization_result": optimization_result,
        "step7_analytics_overview": analytics_overview,
        "step7b_opportunity_risk_report": risk_report,
        "step8_scenario_comparison": simulation_comparison,
        "step8b_current_vs_proposed": current_vs_proposed,
    }

    if verbose:
        pipe = analytics_overview["opportunity_pipeline"]
        print("=" * 72)
        print("PHARMALEADAI ASSIGNMENT & ANALYTICS — DEMONSTRATION (SYNTHETIC DATA)")
        print("=" * 72)
        print(f"1. Representatives loaded: {reps_payload['count']} (DB source: {analytics_overview['data_source']})")
        print(f"2. Incoming sample leads:  {leads_payload['count']} | Opportunities: {pipe['total_opportunities']}")
        print(
            f"3-4. Top recommendation for LEAD-DEMO-101: {recommendation['recommended_rep_name']} "
            f"(Score: {recommendation['candidates'][0]['total_score']}/100)"
        )
        print(f"     Explanation: {approved['explanation']}")
        print(
            f"5. Conflict detector (simulated REP-04 on leave): "
            f"{conflict_preview['total_conflicts']} conflict(s), critical={conflict_preview['has_critical_conflicts']}"
        )
        print(
            f"6. Multi-lead optimizer ({optimization_result['solver_used']}): "
            f"assigned={optimization_result['assigned_count']}, "
            f"unassigned={optimization_result['unassigned_count']}, "
            f"status={optimization_result['optimization_status']}"
        )
        print(
            f"7. Analytics & Risk: total={analytics_overview['summary']['total_leads']}, "
            f"assigned={analytics_overview['summary']['assigned_leads']}, "
            f"pipeline_lakhs={pipe['total_active_pipeline_value']}, "
            f"high_risk_opps={risk_report['high_or_critical_count']}, "
            f"overall_risk={analytics_overview['risk_indicators']['overall_risk_level']}, "
            f"conversion_available={analytics_overview['conversion_metrics']['available']}"
        )
        print("8. Scenario comparison table:")
        for row in simulation_comparison["comparison_table"]:
            print(
                f"   - {row['scenario_name']}: assigned={row['assigned_leads']}, "
                f"unassigned={row['unassigned_leads']}, total_score={row['total_matching_score']}, "
                f"fairness={row['jain_fairness_index']}, score_delta={row['score_delta_vs_current']}"
            )
        print("9. Dashboard JSON serialization check: OK")
        print("=" * 72)

    json.dumps(output)
    return output


if __name__ == "__main__":
    run_demonstration(verbose=True)
