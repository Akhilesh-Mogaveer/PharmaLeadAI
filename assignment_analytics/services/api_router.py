"""FastAPI-compatible APIRouter factory for PharmaLeadAI assignment and analytics."""

from typing import Any, Dict, List, Optional

from .dashboard_service import DashboardService

try:
    from fastapi import APIRouter, HTTPException

    FASTAPI_AVAILABLE = True
except ImportError:  # pragma: no cover - FastAPI is optional in standalone mode
    APIRouter = None
    HTTPException = None
    FASTAPI_AVAILABLE = False


def create_member4_router(service: Optional[DashboardService] = None) -> Any:
    """Create a FastAPI APIRouter aligned with frontend/src/services/apiContracts.ts.

    Mount onto the team's primary FastAPI application:
        app.include_router(create_assignment_analytics_router(dashboard_service))
    """
    if not FASTAPI_AVAILABLE:
        raise ImportError(
            "FastAPI is not installed. Use DashboardService directly or install 'fastapi'."
        )

    svc = service or DashboardService()
    router = APIRouter(
        prefix="/api", tags=["Assignment, Optimization, Risk & Analytics"]
    )

    @router.get("/leads")
    def list_leads(
        territory: Optional[str] = None,
        product: Optional[str] = None,
        priority: Optional[str] = None,
        assignment_status: Optional[str] = None,
    ) -> Dict[str, Any]:
        return svc.list_leads(
            territory=territory,
            product=product,
            priority=priority,
            assignment_status=assignment_status,
        )

    @router.post("/leads")
    def create_lead(payload: Dict[str, Any]) -> Dict[str, Any]:
        try:
            return svc.create_lead(payload)
        except (KeyError, TypeError, ValueError) as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @router.get("/leads/{lead_id}")
    def get_lead(lead_id: str) -> Dict[str, Any]:
        try:
            return svc.get_lead(lead_id)
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc

    @router.put("/leads/{lead_id}")
    def update_lead(lead_id: str, payload: Dict[str, Any]) -> Dict[str, Any]:
        try:
            return svc.update_lead(lead_id, payload)
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @router.get("/representatives")
    def list_representatives(only_available: bool = False) -> Dict[str, Any]:
        return svc.list_representatives(only_available=only_available)

    @router.post("/representatives")
    def add_representative(payload: Dict[str, Any]) -> Dict[str, Any]:
        try:
            return svc.add_representative(payload)
        except (KeyError, TypeError, ValueError) as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @router.get("/representatives/{representative_id}")
    def get_representative(representative_id: str) -> Dict[str, Any]:
        try:
            return svc.get_representative(representative_id)
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc

    @router.put("/representatives/{representative_id}")
    def update_representative(
        representative_id: str, payload: Dict[str, Any]
    ) -> Dict[str, Any]:
        try:
            return svc.update_representative(representative_id, payload)
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @router.get("/opportunities")
    def list_opportunities() -> Dict[str, Any]:
        return svc.list_opportunities()

    @router.post("/opportunities")
    def add_opportunity(payload: Dict[str, Any]) -> Dict[str, Any]:
        try:
            return svc.add_opportunity(payload)
        except (KeyError, TypeError, ValueError) as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @router.get("/tasks")
    def list_tasks() -> Dict[str, Any]:
        return svc.list_tasks()

    @router.post("/tasks")
    def add_task(payload: Dict[str, Any]) -> Dict[str, Any]:
        try:
            return svc.add_task(payload)
        except (KeyError, TypeError, ValueError) as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @router.put("/tasks/{task_id}")
    def update_task(task_id: str, payload: Dict[str, Any]) -> Dict[str, Any]:
        try:
            return svc.update_task(task_id, payload)
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @router.get("/activities")
    def list_activities() -> Dict[str, Any]:
        return svc.list_activities()

    @router.post("/activities")
    def add_activity(payload: Dict[str, Any]) -> Dict[str, Any]:
        try:
            return svc.add_activity(payload)
        except (KeyError, TypeError, ValueError) as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @router.post("/assignments/recommend")
    def recommend_assignments(payload: Dict[str, Any]) -> Dict[str, Any]:
        lead_id = payload.get("lead_id") or payload.get("leadId")
        if not lead_id:
            raise HTTPException(status_code=400, detail="lead_id is required.")
        try:
            return svc.recommend_assignments(
                lead_id=lead_id,
                weights=payload.get("weights"),
                include_ineligible=bool(payload.get("include_ineligible", True)),
            )
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @router.post("/assignments/{lead_id}/approve")
    def approve_assignment(
        lead_id: str, payload: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        body = payload or {}
        try:
            return svc.approve_assignment(
                lead_id=lead_id,
                representative_id=body.get("representative_id") or body.get("repId"),
                auto_select=bool(body.get("auto_select", False)),
                weights=body.get("weights"),
                actor=str(body.get("actor", "Sales Manager")),
                allow_override=bool(body.get("allow_override", False)),
                override_reason=body.get("override_reason") or body.get("reason"),
            )
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @router.post("/assignments/{lead_id}/escalate")
    def escalate_assignment(lead_id: str, payload: Dict[str, Any]) -> Dict[str, Any]:
        try:
            return svc.escalate_assignment(
                lead_id=lead_id,
                reason=str(payload.get("reason", "")),
                actor=str(payload.get("actor", "Sales Manager")),
            )
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @router.post("/assignments/{lead_id}/reject")
    def reject_assignment(lead_id: str, payload: Dict[str, Any]) -> Dict[str, Any]:
        try:
            return svc.reject_recommendation(
                lead_id=lead_id,
                recommended_rep_name=str(payload.get("recommended_rep_name", "")),
                reason=str(payload.get("reason", "")),
                actor=str(payload.get("actor", "Sales Manager")),
            )
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @router.get("/assignments/logs")
    def list_assignment_logs() -> Dict[str, Any]:
        return svc.list_assignment_logs()

    @router.post("/assignments/batch")
    def batch_assign(payload: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        body = payload or {}
        try:
            return svc.batch_assign(
                lead_ids=body.get("lead_ids"),
                weights=body.get("weights"),
                commit=bool(body.get("commit", True)),
            )
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @router.post("/assignments/optimize")
    def optimize_assignments(payload: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        body = payload or {}
        try:
            return svc.optimize_assignments(
                lead_ids=body.get("lead_ids"),
                weights=body.get("weights"),
                commit=bool(body.get("commit", False)),
                force_fallback=bool(body.get("force_fallback", False)),
            )
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @router.post("/assignments/conflicts")
    def detect_conflicts(payload: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        body = payload or {}
        return svc.get_conflict_report(proposed_assignments=body.get("proposed_assignments"))

    @router.get("/analytics/overview")
    def analytics_overview(reference_date: Optional[str] = None) -> Dict[str, Any]:
        return svc.get_analytics_overview(reference_date=reference_date)

    @router.get("/analytics/risk")
    def analytics_risk(reference_date: Optional[str] = None) -> Dict[str, Any]:
        return svc.get_opportunity_risk_report(reference_date=reference_date)

    @router.post("/simulation/run")
    def simulate_scenario(payload: Dict[str, Any]) -> Dict[str, Any]:
        try:
            return svc.simulate_scenario(payload)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @router.post("/simulation/compare-current")
    def compare_current(payload: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        try:
            return svc.compare_current_vs_proposed(payload)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    @router.post("/simulation/compare")
    def compare_scenarios(payload: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        body = payload or {}
        scenarios: Optional[List[Dict[str, Any]]] = body.get("scenarios")
        try:
            return svc.compare_scenarios(scenarios_payload=scenarios)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    return router


create_assignment_analytics_router = create_member4_router
