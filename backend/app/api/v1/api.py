from fastapi import APIRouter

from app.api.v1.endpoints import (
    activities,
    analytics,
    assignments,
    audit,
    auth,
    compliance,
    contacts,
    copilot,
    demo,
    imports,
    integrations,
    leads,
    monitoring,
    notifications,
    opportunities,
    organizations,
    predictions,
    products,
    qualification,
    representatives,
    tasks,
    territories,
    users,
)

api_router = APIRouter()
api_router.include_router(auth.router, prefix="/auth", tags=["Authentication"])
api_router.include_router(users.router, prefix="/users", tags=["Users & Roles"])
api_router.include_router(organizations.router, prefix="/organizations", tags=["Organizations"])
api_router.include_router(contacts.router, prefix="/contacts", tags=["Contacts"])
api_router.include_router(leads.router, prefix="/leads", tags=["Leads & Raw Submissions"])
api_router.include_router(qualification.router, prefix="/leads", tags=["Lead Qualification"])
api_router.include_router(imports.router, prefix="/imports", tags=["File Uploads & Extraction"])
api_router.include_router(assignments.router, prefix="/assignments", tags=["Intelligent Assignments"])
api_router.include_router(representatives.router, prefix="/representatives", tags=["Representatives"])
api_router.include_router(territories.router, prefix="/territories", tags=["Territories"])
api_router.include_router(products.router, prefix="/products", tags=["Products"])
api_router.include_router(opportunities.router, prefix="/opportunities", tags=["Opportunities & Stakeholders"])
api_router.include_router(activities.router, prefix="/activities", tags=["Activities"])
api_router.include_router(tasks.router, prefix="/tasks", tags=["Tasks"])
api_router.include_router(notifications.router, prefix="/notifications", tags=["Notifications"])
api_router.include_router(analytics.router, prefix="/analytics", tags=["Analytics"])
api_router.include_router(compliance.router, prefix="/compliance", tags=["Compliance & Consent"])
api_router.include_router(audit.router, prefix="/audit", tags=["Immutable Audit Logs"])
api_router.include_router(predictions.router, prefix="/predictions", tags=["Predictions & Risk Flags"])
api_router.include_router(monitoring.router, prefix="/monitoring", tags=["AI Model Monitoring & Feedback"])
api_router.include_router(copilot.router, prefix="/copilot", tags=["Grounded AI Copilot"])
api_router.include_router(demo.router, prefix="/demo", tags=["Judging Demonstration Environment"])
api_router.include_router(integrations.router, prefix="/integrations", tags=["Team Integrations & Scenarios"])
