"""PharmaLeadAI Member 4: Assignment, Optimization, and Analytics package."""

from .analytics import OpportunityAnalytics
from .assignment import (
    AssignmentDecision,
    AssignmentEngine,
    AssignmentWeights,
    CandidateEvaluation,
)
from .conflict_detection import (
    ConflictDetector,
    ConflictRecord,
    compute_fairness_metrics,
)
from .integration import (
    VALID_OPPORTUNITY_STAGES,
    adapt_lead_payload,
    adapt_opportunity_payload,
    adapt_representative_payload,
    to_frontend_lead,
    to_frontend_representative,
)
from .leads import Lead, LeadManager
from .optimization import ORTOOLS_AVAILABLE, AssignmentOptimizer
from .representatives import Representative, RepresentativeManager
from .services import (
    FASTAPI_AVAILABLE,
    DashboardService,
    create_member4_router,
)
from .simulation import ScenarioSimulator, SimulationScenario

__all__ = [
    "AssignmentDecision",
    "AssignmentEngine",
    "AssignmentOptimizer",
    "AssignmentWeights",
    "CandidateEvaluation",
    "ConflictDetector",
    "ConflictRecord",
    "DashboardService",
    "FASTAPI_AVAILABLE",
    "Lead",
    "LeadManager",
    "ORTOOLS_AVAILABLE",
    "OpportunityAnalytics",
    "Representative",
    "RepresentativeManager",
    "ScenarioSimulator",
    "SimulationScenario",
    "VALID_OPPORTUNITY_STAGES",
    "adapt_lead_payload",
    "adapt_opportunity_payload",
    "adapt_representative_payload",
    "compute_fairness_metrics",
    "create_member4_router",
    "to_frontend_lead",
    "to_frontend_representative",
]
