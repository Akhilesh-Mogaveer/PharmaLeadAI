from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.permissions import get_current_user
from app.db.session import get_db
from app.models.crm import Lead, SalesRepresentative, Territory
from app.models.iam import User
from app.models.workflow import Opportunity
from app.utils.responses import api_response

router = APIRouter()


@router.get("/overview")
def analytics_overview(
    territory_id: Optional[str] = None,
    from_date: Optional[str] = None,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lead_q = db.query(Lead).filter(Lead.is_archived.is_(False))
    opp_q = db.query(Opportunity).filter(Opportunity.is_archived.is_(False))
    if territory_id:
        lead_q = lead_q.filter(Lead.territory_id == territory_id)
    if from_date:
        try:
            dt = datetime.fromisoformat(from_date)
            lead_q = lead_q.filter(Lead.created_at >= dt)
            opp_q = opp_q.filter(Opportunity.created_at >= dt)
        except ValueError:
            pass

    total_leads = lead_q.count()
    qualified_leads = lead_q.filter(Lead.qualification_score >= 60).count()
    hot_leads = lead_q.filter(Lead.priority == "Hot").count()
    pending_assignments = lead_q.filter(Lead.assigned_rep_id.is_(None)).count()

    active_opps = opp_q.filter(~Opportunity.stage.in_(["Won", "Lost"])).count()
    won_opps = opp_q.filter(Opportunity.stage == "Won").count()
    pipeline_value = (
        opp_q.filter(Opportunity.stage != "Lost")
        .with_entities(func.coalesce(func.sum(Opportunity.estimated_value_lakhs), 0))
        .scalar()
    )
    conversion_rate = round((opp_q.count() / total_leads) * 100, 2) if total_leads > 0 else 0.0

    return api_response(
        {
            "total_leads": total_leads,
            "qualified_leads": qualified_leads,
            "high_priority_leads": hot_leads,
            "pending_assignments": pending_assignments,
            "active_opportunities": active_opps,
            "won_opportunities": won_opps,
            "pipeline_value_lakhs": float(pipeline_value or 0),
            "lead_to_opportunity_rate_pct": conversion_rate,
        }
    )


@router.get("/leads")
def analytics_leads(
    territory_id: Optional[str] = None,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Lead).filter(Lead.is_archived.is_(False))
    if territory_id:
        q = q.filter(Lead.territory_id == territory_id)

    by_therapy = (
        q.with_entities(Lead.therapeutic_area, func.count(Lead.id), func.avg(Lead.qualification_score))
        .group_by(Lead.therapeutic_area)
        .all()
    )
    by_source = (
        q.with_entities(Lead.lead_source, func.count(Lead.id))
        .group_by(Lead.lead_source)
        .all()
    )
    return api_response(
        {
            "by_therapeutic_area": [
                {"therapeutic_area": area, "count": cnt, "avg_score": round(float(avg or 0), 1)}
                for area, cnt, avg in by_therapy
            ],
            "by_source": [{"lead_source": src, "count": cnt} for src, cnt in by_source],
        }
    )


@router.get("/opportunities")
def analytics_opportunities(
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(
            Opportunity.stage,
            func.count(Opportunity.id),
            func.coalesce(func.sum(Opportunity.estimated_value_lakhs), 0),
        )
        .filter(Opportunity.is_archived.is_(False))
        .group_by(Opportunity.stage)
        .all()
    )
    return api_response(
        [
            {"stage": st, "count": cnt, "total_value_lakhs": float(val)}
            for st, cnt, val in rows
        ]
    )


@router.get("/representatives")
def analytics_representatives(
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    reps = db.query(SalesRepresentative).filter(SalesRepresentative.is_active.is_(True)).all()
    return api_response(
        [
            {
                "id": r.id,
                "full_name": r.full_name,
                "city": r.city,
                "active_lead_count": r.active_lead_count,
                "max_capacity": r.max_capacity,
                "spare_capacity": max(0, r.max_capacity - r.active_lead_count),
                "conversion_rate_pct": float(r.conversion_rate_pct),
            }
            for r in reps
        ]
    )


@router.get("/territories")
def analytics_territories(
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    territories = db.query(Territory).all()
    out = []
    for t in territories:
        lead_cnt = db.query(Lead).filter(Lead.territory_id == t.id, Lead.is_archived.is_(False)).count()
        out.append(
            {
                "territory_id": t.id,
                "code": t.code,
                "name": t.name,
                "region": t.region,
                "active_leads": lead_cnt,
            }
        )
    return api_response(out)
