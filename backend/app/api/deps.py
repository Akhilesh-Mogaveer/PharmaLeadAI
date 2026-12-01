from fastapi import Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.services.compliance_service import ComplianceService
from app.services.contact_service import ContactService
from app.services.intelligence_orchestrator import IntelligenceOrchestrator
from app.services.lead_service import LeadService
from app.services.opportunity_service import OpportunityService
from app.services.organization_service import OrganizationService


def get_lead_service(db: Session = Depends(get_db)) -> LeadService:
    return LeadService(db)


def get_organization_service(db: Session = Depends(get_db)) -> OrganizationService:
    return OrganizationService(db)


def get_contact_service(db: Session = Depends(get_db)) -> ContactService:
    return ContactService(db)


def get_intelligence_orchestrator(db: Session = Depends(get_db)) -> IntelligenceOrchestrator:
    return IntelligenceOrchestrator(db)


def get_opportunity_service(db: Session = Depends(get_db)) -> OpportunityService:
    return OpportunityService(db)


def get_compliance_service(db: Session = Depends(get_db)) -> ComplianceService:
    return ComplianceService(db)
