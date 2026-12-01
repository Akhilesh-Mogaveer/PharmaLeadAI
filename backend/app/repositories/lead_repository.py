from typing import List, Optional, Tuple
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.core.permissions import ROLE_BD_MANAGER, ROLE_SALES_REP
from app.models.crm import Lead, LeadFieldProvenance, Organization
from app.repositories.base_repository import BaseRepository


class LeadRepository(BaseRepository[Lead]):
    def __init__(self, db: Session) -> None:
        super().__init__(Lead, db)

    def count(self) -> int:
        return self.db.query(Lead).count()

    def get_by_id(self, id: str, load_relations: bool = True) -> Optional[Lead]:
        q = self.db.query(Lead)
        if load_relations:
            q = q.options(
                joinedload(Lead.organization),
                joinedload(Lead.primary_contact),
                joinedload(Lead.assigned_rep),
                joinedload(Lead.provenance_records),
            )
        return q.filter(Lead.id == id, Lead.is_archived.is_(False)).first()

    def list_leads(
        self,
        search: Optional[str] = None,
        entity_type: Optional[str] = None,
        therapeutic_area: Optional[str] = None,
        lead_source: Optional[str] = None,
        priority: Optional[str] = None,
        min_score: Optional[int] = None,
        max_score: Optional[int] = None,
        assignment_status: Optional[str] = None,
        territory_id: Optional[str] = None,
        representative_id: Optional[str] = None,
        sort_by: str = "qualification_score",
        sort_dir: str = "desc",
        page: int = 1,
        page_size: int = 20,
        user_role: str = "",
        rep_profile_id: Optional[str] = None,
        user_id: Optional[str] = None,
    ) -> Tuple[List[Lead], int]:
        q = (
            self.db.query(Lead)
            .join(Organization, Lead.organization_id == Organization.id)
            .options(
                joinedload(Lead.organization),
                joinedload(Lead.primary_contact),
                joinedload(Lead.assigned_rep),
            )
            .filter(Lead.is_archived.is_(False))
        )

        # RBAC row-level filtering
        if user_role == ROLE_SALES_REP:
            if rep_profile_id is not None:
                q = q.filter(or_(Lead.assigned_rep_id == rep_profile_id, Lead.created_by_id == user_id))
            else:
                q = q.filter(Lead.created_by_id == user_id)
        elif user_role == ROLE_BD_MANAGER:
            q = q.filter(
                or_(
                    Lead.entity_type.in_(["Distributor", "Multispecialty Hospital", "Research Institution"]),
                    Lead.created_by_id == user_id,
                )
            )

        # Dimension filtering
        if search:
            pattern = f"%{search}%"
            q = q.filter(
                or_(
                    Lead.lead_code.ilike(pattern),
                    Organization.name.ilike(pattern),
                    Lead.city.ilike(pattern),
                    Lead.product_interest.ilike(pattern),
                )
            )
        if entity_type:
            q = q.filter(Lead.entity_type == entity_type)
        if therapeutic_area:
            q = q.filter(Lead.therapeutic_area == therapeutic_area)
        if lead_source:
            q = q.filter(Lead.lead_source == lead_source)
        if priority:
            q = q.filter(Lead.priority == priority)
        if min_score is not None:
            q = q.filter(Lead.qualification_score >= min_score)
        if max_score is not None:
            q = q.filter(Lead.qualification_score <= max_score)
        if assignment_status == "assigned":
            q = q.filter(Lead.assigned_rep_id.is_not(None))
        elif assignment_status == "unassigned":
            q = q.filter(Lead.assigned_rep_id.is_(None))
        if territory_id:
            q = q.filter(Lead.territory_id == territory_id)
        if representative_id:
            q = q.filter(Lead.assigned_rep_id == representative_id)

        total_count = q.count()

        sort_col = {
            "qualification_score": Lead.qualification_score,
            "created_at": Lead.created_at,
            "city": Lead.city,
            "conversion_probability": Lead.conversion_probability,
            "verification_trust_score": Lead.verification_trust_score,
        }.get(sort_by, Lead.qualification_score)

        order_expr = sort_col.asc() if sort_dir.lower() == "asc" else sort_col.desc()
        items = q.order_by(order_expr).offset((page - 1) * page_size).limit(page_size).all()
        return items, total_count

    def get_provenance_records(self, lead_id: str) -> List[LeadFieldProvenance]:
        return (
            self.db.query(LeadFieldProvenance)
            .filter(LeadFieldProvenance.lead_id == lead_id)
            .order_by(LeadFieldProvenance.created_at.desc())
            .all()
        )
