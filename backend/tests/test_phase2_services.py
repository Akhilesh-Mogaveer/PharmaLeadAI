import pytest
from app.core.exceptions import AppException
from app.models.crm import Lead, Organization
from app.models.iam import Role, User
from app.schemas.crm import OrganizationCreate, ContactCreate, LeadCreate, LeadUpdate
from app.schemas.operations import ApprovedContentCreateRequest
from app.schemas.workflow import OpportunityCreateRequest, OpportunityStageChangeRequest
from app.services import (
    LeadService,
    OrganizationService,
    ContactService,
    OpportunityService,
    ComplianceService,
    IntelligenceOrchestrator,
)


@pytest.fixture
def test_actor(db_session):
    role = db_session.query(Role).filter(Role.name == "Administrator").first()
    if not role:
        role = Role(name="Administrator", description="Full system access")
        db_session.add(role)
        db_session.flush()

    user = db_session.query(User).filter(User.email == "test_service_admin@pharmalead.in").first()
    if not user:
        user = User(
            email="test_service_admin@pharmalead.in",
            full_name="Service Test Admin",
            password_hash="secure_hash_here",
            role_id=role.id,
        )
        db_session.add(user)
        db_session.commit()
        db_session.refresh(user)
    return user


def test_organization_service_prevents_circular_hierarchy(db_session, test_actor):
    org_service = OrganizationService(db_session)

    org = org_service.create_organization(
        payload=OrganizationCreate(
            name="Fortis Healthcare Central",
            entityType="Multispecialty Hospital",
            city="Bengaluru",
            state="Karnataka",
        ),
        actor=test_actor,
    )

    # Attempting to set an organization as its own parent must raise AppException
    from app.schemas.crm import OrganizationUpdate
    with pytest.raises(AppException) as exc_info:
        org_service.update_organization(
            organization_id=org.id,
            payload=OrganizationUpdate(parentOrganizationId=org.id),
            actor=test_actor,
        )
    assert exc_info.value.code == "CIRCULAR_PARENT_ORGANIZATION"


def test_lead_service_authoritative_qualification_and_score_protection(db_session, test_actor):
    org_service = OrganizationService(db_session)
    lead_service = LeadService(db_session)

    org = org_service.create_organization(
        payload=OrganizationCreate(
            name="HCG Cancer Centre",
            entityType="Multispecialty Hospital",
            city="Bengaluru",
            state="Karnataka",
        ),
        actor=test_actor,
    )

    # 1. Create lead - backend computes qualification score authoritatively
    lead = lead_service.create_lead(
        payload=LeadCreate(
            organizationId=org.id,
            entityType="Multispecialty Hospital",
            therapeuticArea="Oncology",
            productInterest="OncoTrack Liquid Biopsy",
            city="Bengaluru",
            purchaseIntent="High - Immediate Evaluation",
        ),
        actor=test_actor,
    )

    assert lead.qualification_score > 0
    assert lead.priority in ("Hot", "Warm", "Cold")

    # 2. Verify soft delete (archive)
    archived = lead_service.archive_lead(lead.id, actor=test_actor)
    assert archived.is_archived is True
    assert archived.status == "Archived"


def test_compliance_service_auto_gate_prohibited_claims(db_session, test_actor):
    comp_service = ComplianceService(db_session)

    # Content with prohibited superlative claim "100% guarantee" must be automatically blocked
    content = comp_service.submit_approved_content(
        payload=ApprovedContentCreateRequest(
            contentType="Marketing Email",
            subject="Miracle Therapy Announcement",
            body="Our new therapeutic regimen offers a 100% guarantee of complete remission with zero side effects.",
        ),
        actor=test_actor,
    )

    assert content.status == "Blocked - Pending Review"
    assert "100% guarantee" in content.compliance_flags
    assert "zero side effects" in content.compliance_flags


def test_intelligence_orchestrator_verification_forecast_and_screening(db_session, test_actor):
    org_service = OrganizationService(db_session)
    lead_service = LeadService(db_session)
    orchestrator = IntelligenceOrchestrator(db_session)

    org = org_service.create_organization(
        payload=OrganizationCreate(
            name="Aster CMI Hospital",
            registrationNumber="AST-KA-BLR-8841",
            entityType="Multispecialty Hospital",
            city="Bengaluru",
            state="Karnataka",
        ),
        actor=test_actor,
    )

    lead = lead_service.create_lead(
        payload=LeadCreate(
            organizationId=org.id,
            entityType="Multispecialty Hospital",
            therapeuticArea="Cardiology",
            productInterest="CardioGuard Troponin Panel",
            city="Bengaluru",
            purchaseIntent="High - Immediate Evaluation",
        ),
        actor=test_actor,
    )

    # 1. Phase 3: Lead Trust Verification
    verification = orchestrator.evaluate_lead_verification(lead.id)
    assert "verification_trust_score" in verification
    assert 0 <= verification["verification_trust_score"] <= 100
    assert verification["verification_tier"] in ("VERIFIED", "UNVERIFIED", "SUSPICIOUS")

    # 2. Phase 6: ML Conversion Probability Forecast
    forecast = orchestrator.forecast_conversion_probability(lead.id)
    assert 0.0 <= forecast.conversion_probability <= 1.0
    assert forecast.prediction_tier in ("High", "Moderate", "Low")
    assert len(forecast.top_drivers) >= 2

    # 3. Phase 8: Pharmaceutical Fraud & Misuse Screening
    screening = orchestrator.screen_fraud_and_procurement_risk(lead.id)
    assert screening.compliance_risk_level in ("LOW", "MODERATE", "HIGH")
    assert screening.review_priority_queue in ("ROUTINE", "REVIEW", "URGENT_INVESTIGATION")

    # 4. Evidence Graph Generation
    graph = orchestrator.generate_evidence_graph(lead.id)
    assert graph.lead_id == lead.id
    assert len(graph.nodes) >= 1
    assert any(n.entity_type == "Organization" for n in graph.nodes)
