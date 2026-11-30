"""
Phase 16 — Judging-Ready Reproducible Demonstration & Non-Production Role Session Controller.
Disabled automatically when APP_ENV == 'production'. Never exposes or embeds static credentials.
"""
from decimal import Decimal
import secrets
from fastapi import APIRouter, Depends, Request, status
from pydantic import BaseModel
from sqlalchemy.orm import Session, joinedload

from app.api.v1.endpoints.auth import ensure_default_roles, serialize_user
from app.core.config import get_settings
from app.core.exceptions import AppException
from app.core.permissions import ALL_ROLES
from app.core.security import create_token, hash_password
from app.db.session import get_db
from app.models.crm import (
    Contact,
    Lead,
    LeadFieldProvenance,
    Organization,
    Product,
    RawLeadSubmission,
    RepresentativeSpecialization,
    RepresentativeTerritory,
    SalesRepresentative,
    Territory,
)
from app.models.iam import User
from app.models.operations import ConsentRecord, OpportunityRiskFlag
from app.models.workflow import Assignment, Opportunity, OpportunityStageHistory, QualificationScore, Task
from app.services.audit_service import record_audit_event
from app.services.qualification_service import record_or_compute_qualification
from app.utils.responses import api_response

router = APIRouter()


ROLE_TO_DEMO_USER = {
    "Administrator": ("admin@pharmalead-demo.in", "Rohan Deshpande"),
    "Sales Manager": ("manager@pharmalead-demo.in", "Meenakshi Iyer"),
    "Sales Representative": ("ananya.rao@pharmalead-demo.in", "Ananya Rao"),
    "Business Development Manager": ("vikram.malhotra@pharmalead-demo.in", "Vikram Malhotra"),
}


class DemoSessionRequest(BaseModel):
    role_name: str = "Sales Manager"


def _assert_demo_allowed() -> None:
    settings = get_settings()
    if settings.APP_ENV.lower() == "production":
        raise AppException(
            "Interactive demonstration endpoints are disabled in production.",
            status_code=status.HTTP_403_FORBIDDEN,
            code="DEMO_DISABLED_IN_PRODUCTION",
        )


def ensure_reproducible_demo_seed(db: Session, reset_records: bool = False) -> dict:
    """Seeds or resets the 3 canonical Indian B2B life-sciences records led by ABC Multispecialty Hospital."""
    roles = ensure_default_roles(db)
    ephemeral_pw = secrets.token_urlsafe(18)

    users_by_role: dict[str, User] = {}
    for role_name, (email, full_name) in ROLE_TO_DEMO_USER.items():
        u = (
            db.query(User)
            .options(joinedload(User.role), joinedload(User.representative_profile))
            .filter(User.email == email)
            .first()
        )
        if not u:
            u = User(
                email=email,
                full_name=full_name,
                password_hash=hash_password(ephemeral_pw),
                role_id=roles[role_name].id,
                is_active=True,
            )
            db.add(u)
            db.flush()
            u.role = roles[role_name]
        users_by_role[role_name] = u

    if reset_records:
        db.query(OpportunityRiskFlag).delete()
        db.query(OpportunityStageHistory).delete()
        db.query(Task).delete()
        db.query(Opportunity).delete()
        db.query(Assignment).delete()
        db.query(QualificationScore).delete()
        db.query(LeadFieldProvenance).delete()
        db.query(RawLeadSubmission).delete()
        db.query(Lead).delete()
        db.flush()

    # Territories (3)
    terr_specs = [
        ("TERR-KA-BLR", "Karnataka Metro (Bengaluru)", "South Zone", ["Bengaluru"]),
        ("TERR-KA-COAST", "Karnataka Coastal (Mangaluru / Udupi)", "South Zone", ["Mangaluru", "Udupi"]),
        ("TERR-MH-MUM", "Maharashtra West (Mumbai / Pune)", "West Zone", ["Mumbai", "Pune"]),
    ]
    terr_map: dict[str, Territory] = {}
    for code, name, region, cities in terr_specs:
        t = db.query(Territory).filter(Territory.code == code).first()
        if not t:
            t = Territory(code=code, name=name, region=region, cities=cities)
            db.add(t)
            db.flush()
        terr_map[code] = t

    # Products (3)
    prod_specs = [
        ("ONC-NGS-500", "OncoTrack Comprehensive NGS Assay Suite", "Oncology", "Molecular Assay", "CDSCO Class C IVD"),
        ("ONC-LBX-120", "OncoTrack Liquid Biopsy ctDNA Kit", "Oncology", "Companion Diagnostics", "CDSCO Class C IVD"),
        ("VAC-CLD-900", "VaxiShield Adult & Institutional Immunization Portfolio", "Vaccines", "Institutional Biologics", "Schedule H1 Biologic"),
    ]
    prod_map: dict[str, Product] = {}
    for sku, pname, area, cat, reg in prod_specs:
        p = db.query(Product).filter(Product.sku_code == sku).first()
        if not p:
            p = Product(sku_code=sku, name=pname, therapeutic_area=area, category=cat, regulatory_class=reg)
            db.add(p)
            db.flush()
        prod_map[sku] = p

    # Representatives (3)
    rep_specs = [
        ("REP-01", "Ananya Rao", "ananya.rao@pharmalead-demo.in", "Bengaluru", 12, 4, "38.50", "TERR-KA-BLR", "Oncology", "Multispecialty Hospital, Specialty Clinic", users_by_role["Sales Representative"].id),
        ("REP-02", "Karthik Shetty", "karthik.shetty@pharmalead-demo.in", "Mangaluru", 10, 5, "34.20", "TERR-KA-COAST", "Diagnostics", "Diagnostic Laboratory, Multispecialty Hospital", None),
        ("REP-04", "Arjun Mehta", "arjun.mehta@pharmalead-demo.in", "Mumbai", 12, 6, "36.00", "TERR-MH-MUM", "Vaccines", "Distributor, Multispecialty Hospital", None),
    ]
    rep_map: dict[str, SalesRepresentative] = {}
    for code, rname, remail, rcity, max_c, act_c, conv, t_code, spec_area, seg, uid in rep_specs:
        r = db.query(SalesRepresentative).filter(SalesRepresentative.employee_code == code).first()
        if not r:
            r = SalesRepresentative(
                user_id=uid,
                employee_code=code,
                full_name=rname,
                email=remail,
                city=rcity,
                max_capacity=max_c,
                active_lead_count=act_c,
                conversion_rate_pct=Decimal(conv),
                availability_status="Available",
            )
            db.add(r)
            db.flush()
            db.add(RepresentativeTerritory(representative_id=r.id, territory_id=terr_map[t_code].id, is_primary=True))
            db.add(
                RepresentativeSpecialization(
                    representative_id=r.id,
                    therapeutic_area=spec_area,
                    segment_focus=seg,
                    is_primary=True,
                )
            )
        elif reset_records:
            r.active_lead_count = act_c
            r.availability_status = "Available"
        rep_map[code] = r

    # Organizations & Contacts & Leads (3 canonical records ensured idempotently)
    if not db.query(Lead).filter(Lead.lead_code == "LEAD-1001").first():
        mgr_id = users_by_role["Sales Manager"].id

        def ensure_org_and_contact(name: str, etype: str, reg_no: str, city: str, state: str, t_code: str, scale: str, rel: bool, cname: str, ctitle: str, dept: str, cemail: str, cphone: str):
            org = db.query(Organization).filter(Organization.registration_number == reg_no).first()
            if not org:
                org = Organization(
                    name=name,
                    entity_type=etype,
                    registration_number=reg_no,
                    city=city,
                    state=state,
                    territory_id=terr_map[t_code].id,
                    scale_indicator=scale,
                    existing_relationship=rel,
                )
                db.add(org)
                db.flush()
            contact = db.query(Contact).filter(Contact.organization_id == org.id, Contact.email == cemail).first()
            if not contact:
                contact = Contact(
                    organization_id=org.id,
                    full_name=cname,
                    job_title=ctitle,
                    department=dept,
                    email=cemail,
                    phone=cphone,
                    consent_status="Granted",
                )
                db.add(contact)
                db.flush()
                db.add(
                    ConsentRecord(
                        contact_id=contact.id,
                        purpose="B2B Scientific & Commercial Product Information",
                        channel="Email & Institutional Meeting",
                        consent_status="Granted",
                        source_method="Demo Portal Opt-In",
                        recorded_by_id=mgr_id,
                    )
                )
            return org, contact

        # 1. ABC Multispecialty Hospital — Bengaluru (Flagship Judging Scenario)
        org1, con1 = ensure_org_and_contact(
            "ABC Multispecialty Hospital",
            "Multispecialty Hospital",
            "KA-BLR-HOSP-88412",
            "Bengaluru",
            "Karnataka",
            "TERR-KA-BLR",
            "650 Beds • NABH & NABL Molecular Lab",
            True,
            "Dr. Arvind Deshmukh",
            "Head of Molecular Oncology & Diagnostics",
            "Molecular Oncology",
            "a.deshmukh@abcmultispecialty-demo.in",
            "+91 80 4129 8800",
        )
        lead1 = Lead(
            lead_code="LEAD-1001",
            organization_id=org1.id,
            primary_contact_id=con1.id,
            territory_id=terr_map["TERR-KA-BLR"].id,
            assigned_rep_id=rep_map["REP-01"].id,
            product_id=prod_map["ONC-NGS-500"].id,
            entity_type="Multispecialty Hospital",
            therapeutic_area="Oncology",
            product_interest="OncoTrack Comprehensive NGS Assay Suite",
            lead_source="Product Demo Request",
            city="Bengaluru",
            purchase_intent="High - Immediate Evaluation",
            estimated_potential_lakhs=Decimal("85.00"),
            status="Assigned",
            consent_status="Granted",
            notes="Synthetic Demo Case: Tumor board evaluating in-house solid-tumour NGS panel before Q1 formulary review.",
            created_by_id=mgr_id,
        )
        db.add(lead1)
        db.flush()
        record_or_compute_qualification(db, lead1)

        # 2. Vidhana Oncology & Daycare Centre — Bengaluru (Unassigned Hot Oncology Lead for Live Assignment Demo)
        org2, con2 = ensure_org_and_contact(
            "Vidhana Oncology & Daycare Centre",
            "Specialty Clinic",
            "KA-BLR-CLIN-44109",
            "Bengaluru",
            "Karnataka",
            "TERR-KA-BLR",
            "95 Chemotherapy & Daycare Beds",
            False,
            "Dr. Meera Shenoy",
            "Medical Director — Medical Oncology",
            "Daycare Oncology",
            "m.shenoy@vidhanaonco-demo.in",
            "+91 80 2291 7740",
        )
        lead2 = Lead(
            lead_code="LEAD-1002",
            organization_id=org2.id,
            primary_contact_id=con2.id,
            territory_id=terr_map["TERR-KA-BLR"].id,
            assigned_rep_id=None,
            product_id=prod_map["ONC-LBX-120"].id,
            entity_type="Specialty Clinic",
            therapeutic_area="Oncology",
            product_interest="OncoTrack Liquid Biopsy ctDNA Kit",
            lead_source="Medical Congress (APICON / ASCO India)",
            city="Bengaluru",
            purchase_intent="High - Immediate Evaluation",
            estimated_potential_lakhs=Decimal("54.00"),
            status="Qualified",
            consent_status="Granted",
            notes="Synthetic Demo Case: Unassigned qualified Bengaluru oncology clinic ready for constraint-aware rep routing.",
            created_by_id=mgr_id,
        )
        db.add(lead2)
        db.flush()
        record_or_compute_qualification(db, lead2)

        # 3. Sahyadri BioMed Cold-Chain Distributors — Mumbai
        org3, con3 = ensure_org_and_contact(
            "Sahyadri BioMed Cold-Chain Distributors",
            "Distributor",
            "MH-MUM-DIST-90312",
            "Mumbai",
            "Maharashtra",
            "TERR-MH-MUM",
            "2–8°C GDP Certified Regional Hub",
            True,
            "Rajesh Shah",
            "VP — Institutional Cold-Chain Supply",
            "Institutional Tender & Biologics",
            "r.shah@sahyadribiomed-demo.in",
            "+91 22 6180 3300",
        )
        lead3 = Lead(
            lead_code="LEAD-1007",
            organization_id=org3.id,
            primary_contact_id=con3.id,
            territory_id=terr_map["TERR-MH-MUM"].id,
            assigned_rep_id=rep_map["REP-04"].id,
            product_id=prod_map["VAC-CLD-900"].id,
            entity_type="Distributor",
            therapeutic_area="Vaccines",
            product_interest="VaxiShield Adult & Institutional Immunization Portfolio",
            lead_source="Distributor Referral",
            city="Mumbai",
            purchase_intent="High - Immediate Evaluation",
            estimated_potential_lakhs=Decimal("92.00"),
            status="Assigned",
            consent_status="Granted",
            notes="Synthetic Demo Case: Western India cold-chain rate-contract renewal.",
            created_by_id=mgr_id,
        )
        db.add(lead3)
        db.flush()
        record_or_compute_qualification(db, lead3)

        # Seed flagship Opportunity & Task for ABC Multispecialty Hospital
        opp1 = Opportunity(
            opportunity_code="OPP-301",
            lead_id=lead1.id,
            organization_id=org1.id,
            assigned_rep_id=rep_map["REP-01"].id,
            title="ABC Multispecialty Hospital — OncoTrack NGS Suite",
            therapeutic_area="Oncology",
            product_interest="OncoTrack Comprehensive NGS Assay Suite",
            stage="Meeting Scheduled",
            estimated_value_lakhs=Decimal("85.00"),
            expected_close_date="2026-12-20",
            next_followup_date="2026-12-03",
            notes="Technical assay validation walkthrough scheduled with Molecular Oncology head.",
        )
        db.add(opp1)
        db.flush()
        db.add(
            OpportunityStageHistory(
                opportunity_id=opp1.id,
                previous_stage="Qualified",
                new_stage="Meeting Scheduled",
                changed_by_id=mgr_id,
                note="Assigned to Ananya Rao; tumor board technical walkthrough confirmed.",
            )
        )
        db.add(
            Task(
                title="Deliver NABL validation dossier to Dr. Arvind Deshmukh (ABC Hospital)",
                task_type="Demonstration",
                priority="Hot",
                status="Pending",
                due_date="2026-12-03",
                lead_id=lead1.id,
                opportunity_id=opp1.id,
                assigned_rep_id=rep_map["REP-01"].id,
                notes="Synthetic Demo Task: Confirm reagent-rental capex vs opex preference.",
            )
        )

    db.commit()
    return {
        "leads_count": db.query(Lead).count(),
        "opportunities_count": db.query(Opportunity).count(),
        "representatives_count": db.query(SalesRepresentative).count(),
    }


@router.post("/session")
def issue_demo_role_session(
    payload: DemoSessionRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    _assert_demo_allowed()
    role_name = payload.role_name if payload.role_name in ALL_ROLES else "Sales Manager"
    summary = ensure_reproducible_demo_seed(db, reset_records=False)

    email, _ = ROLE_TO_DEMO_USER[role_name]
    user = (
        db.query(User)
        .options(joinedload(User.role), joinedload(User.representative_profile))
        .filter(User.email == email)
        .first()
    )
    access_token = create_token(user.id, role_name, token_type="access")
    record_audit_event(
        db,
        action="DEMO_SESSION_ISSUED",
        entity_type="User",
        entity_id=user.id,
        actor=user,
        metadata={"role": role_name, "synthetic_demo": True},
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    return api_response(
        {
            "access_token": access_token,
            "token_type": "bearer",
            "user": serialize_user(user),
            "dataset_summary": summary,
            "is_synthetic_demo": True,
        },
        message=f"Active {role_name} demonstration session initialized.",
    )


@router.post("/reset")
def reset_demo_environment(
    request: Request,
    db: Session = Depends(get_db),
):
    _assert_demo_allowed()
    summary = ensure_reproducible_demo_seed(db, reset_records=True)
    record_audit_event(
        db,
        action="DEMO_ENVIRONMENT_RESET",
        entity_type="System",
        entity_id="abc_hospital_demo_v1",
        actor=None,
        metadata=summary,
        correlation_id=getattr(request.state, "request_id", None),
    )
    db.commit()
    return api_response(
        summary,
        message="Demonstration database reset to reproducible ABC Multispecialty Hospital baseline.",
    )
