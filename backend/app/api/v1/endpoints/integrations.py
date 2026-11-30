from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from app.core.permissions import get_current_user
from app.db.session import get_db
from app.models.iam import User
from app.models.operations import ScenarioRun
from app.schemas.operations import ScenarioRunCreateRequest
from app.services.audit_service import record_audit_event
from app.utils.responses import api_response

router = APIRouter()


@router.post("/scenarios", status_code=status.HTTP_201_CREATED)
def create_scenario_run(
    payload: ScenarioRunCreateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    run = ScenarioRun(created_by_id=current_user.id, **payload.model_dump())
    db.add(run)
    db.flush()
    record_audit_event(
        db,
        action="SCENARIO_RUN_STORED",
        entity_type="ScenarioRun",
        entity_id=run.id,
        actor=current_user,
        metadata={"scenario_type": run.scenario_type, "is_demonstration": run.is_demonstration},
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    db.refresh(run)
    return api_response(run, message="Scenario simulation run stored.")


@router.get("/scenarios")
def list_scenario_runs(
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    items = db.query(ScenarioRun).order_by(ScenarioRun.created_at.desc()).all()
    return api_response(items, meta={"total": len(items)})


@router.get("/contracts")
def integration_contracts_manifest(_user: User = Depends(get_current_user)):
    return api_response(
        {
            "member_1_frontend": [
                "/api/v1/auth/*",
                "/api/v1/leads",
                "/api/v1/organizations",
                "/api/v1/contacts",
                "/api/v1/assignments",
                "/api/v1/opportunities",
                "/api/v1/tasks",
                "/api/v1/analytics/*",
                "/api/v1/notifications",
            ],
            "member_3_ai_ml": [
                "POST /api/v1/leads/submissions",
                "POST /api/v1/leads/{lead_id}/qualification",
                "POST /api/v1/assignments/recommend",
                "POST /api/v1/predictions/results",
                "POST /api/v1/predictions/risk-flags",
            ],
            "member_4_copilot_compliance": [
                "POST /api/v1/compliance/approved-content",
                "POST /api/v1/activities",
                "POST /api/v1/integrations/scenarios",
                "GET /api/v1/audit/logs",
            ],
        }
    )
