from app.repositories.assignment_repository import AssignmentRepository
from app.repositories.base_repository import BaseRepository
from app.repositories.compliance_repository import ComplianceRepository
from app.repositories.contact_repository import ContactRepository
from app.repositories.lead_repository import LeadRepository
from app.repositories.opportunity_repository import OpportunityRepository
from app.repositories.organization_repository import OrganizationRepository

__all__ = [
    "BaseRepository",
    "LeadRepository",
    "OrganizationRepository",
    "ContactRepository",
    "OpportunityRepository",
    "AssignmentRepository",
    "ComplianceRepository",
]
