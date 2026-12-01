import pytest
from app.models.crm import Contact, Lead, Organization
from app.models.workflow import Opportunity, Assignment
from app.models.operations import ConsentRecord, ApprovedContent
from app.repositories import (
    LeadRepository,
    OrganizationRepository,
    ContactRepository,
    OpportunityRepository,
    AssignmentRepository,
    ComplianceRepository,
)


def test_organization_repository_crud_and_hierarchy(db_session):
    repo = OrganizationRepository(db_session)

    # 1. Create parent organization
    parent = Organization(
        name="Manipal Health Enterprises",
        entity_type="Multispecialty Hospital",
        registration_number="MHE-PARENT-01",
        city="Bengaluru",
        state="Karnataka",
    )
    repo.add(parent)
    db_session.commit()

    # 2. Create branch campus
    branch = Organization(
        name="Manipal Hospital Whitefield",
        branch_name="Whitefield Campus",
        parent_organization_id=parent.id,
        entity_type="Multispecialty Hospital",
        registration_number="MHE-BLR-WF-02",
        city="Bengaluru",
        state="Karnataka",
    )
    repo.add(branch)
    db_session.commit()

    # 3. Test queries
    fetched_parent = repo.get_by_id(parent.id, load_relations=True)
    assert fetched_parent is not None
    assert len(fetched_parent.branches) == 1
    assert fetched_parent.branches[0].branch_name == "Whitefield Campus"

    # 4. Test list with pagination
    items, total = repo.list_organizations(city="Bengaluru", page=1, page_size=10)
    assert total >= 2
    assert len(items) >= 2


def test_contact_repository_uniqueness_and_retrieval(db_session):
    org_repo = OrganizationRepository(db_session)
    contact_repo = ContactRepository(db_session)

    org = Organization(
        name="Apollo Speciality Hospital",
        entity_type="Multispecialty Hospital",
        city="Chennai",
        state="Tamil Nadu",
    )
    org_repo.add(org)
    db_session.commit()

    c1 = Contact(
        organization_id=org.id,
        full_name="Dr. Sundaram",
        email="sundaram@apollo-test.in",
        job_title="Head of Oncology",
    )
    contact_repo.add(c1)
    db_session.commit()

    # Query by org and email
    found = contact_repo.get_by_org_and_email(org.id, "sundaram@apollo-test.in")
    assert found is not None
    assert found.full_name == "Dr. Sundaram"

    # Query with non-existent email
    not_found = contact_repo.get_by_org_and_email(org.id, "nobody@apollo-test.in")
    assert not_found is None


def test_lead_repository_filtering_and_pagination(db_session):
    org_repo = OrganizationRepository(db_session)
    lead_repo = LeadRepository(db_session)

    org = Organization(
        name="Kidwai Memorial Institute of Oncology",
        entity_type="Research Institution",
        city="Bengaluru",
        state="Karnataka",
    )
    org_repo.add(org)
    db_session.commit()

    lead = Lead(
        lead_code="LEAD-TEST-REPO-01",
        organization_id=org.id,
        entity_type="Research Institution",
        therapeutic_area="Oncology",
        product_interest="OncoTrack NGS Panel",
        lead_source="Institutional Referral",
        city="Bengaluru",
        purchase_intent="High - Immediate Evaluation",
        qualification_score=85,
        priority="Hot",
    )
    lead_repo.add(lead)
    db_session.commit()

    # List with filtering
    items, total = lead_repo.list_leads(therapeutic_area="Oncology", priority="Hot", min_score=80)
    assert total >= 1
    assert any(l.lead_code == "LEAD-TEST-REPO-01" for l in items)


def test_compliance_repository_consents_and_content(db_session):
    org_repo = OrganizationRepository(db_session)
    contact_repo = ContactRepository(db_session)
    comp_repo = ComplianceRepository(db_session)

    org = Organization(
        name="Narayana Health City",
        entity_type="Multispecialty Hospital",
        city="Bengaluru",
        state="Karnataka",
    )
    org_repo.add(org)
    db_session.commit()

    contact = Contact(
        organization_id=org.id,
        full_name="Dr. Devi Prasad",
        email="devi@narayana-test.in",
    )
    contact_repo.add(contact)
    db_session.commit()

    # 1. Add consent
    consent = ConsentRecord(
        contact_id=contact.id,
        purpose="Institutional Research Notice",
        channel="Email",
        consent_status="Granted",
        source_method="Medical Congress Booth",
    )
    comp_repo.add_consent(consent)
    db_session.commit()

    consents, total_consents = comp_repo.list_consents(contact_id=contact.id)
    assert total_consents == 1
    assert consents[0].purpose == "Institutional Research Notice"

    # 2. Add approved content
    content = ApprovedContent(
        content_type="Clinical Information Summary",
        subject="CardioGuard Technical Dossier",
        body="Validated high-sensitivity cardiac troponin testing for emergency department triaging.",
        status="Pending Review",
    )
    comp_repo.add_approved_content(content)
    db_session.commit()

    contents, total_contents = comp_repo.list_approved_content(status_filter="Pending Review")
    assert total_contents >= 1
