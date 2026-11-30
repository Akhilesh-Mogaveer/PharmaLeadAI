"""PharmaLead AI — System Validation, Red-Team Testing & Reliability Benchmarking (Phase 9).

Integrates architecture auditing, end-to-end pipeline demonstration, adversarial red-team testing,
false positive/negative error analysis, model robustness validation, Responsible AI auditing,
and performance benchmarking across Phases 1 through 8.
"""

from .architecture_audit import (
    AuditFinding,
    ArchitectureAuditReport,
    SystemArchitectureAuditor,
)
from .pipeline import (
    PipelineStageStatus,
    StageExecutionRecord,
    UnifiedPipelineInput,
    UnifiedPipelineResult,
    PharmaLeadPipelineOrchestrator,
    PipelineValidator,
    PipelineValidationSummaryReport,
    PipelineReportGenerator,
)
from .red_team import (
    RedTeamTestCase,
    get_all_red_team_cases,
    InputRobustnessTester,
    DocumentAttackTester,
    ManipulationTester,
    RedTeamTestExecutionResult,
    RedTeamAuditReport,
    RedTeamEvaluator,
)
from .error_analysis import (
    FalsePositiveAnalyzer,
    FalseNegativeAnalyzer,
    ScenarioEvaluator,
    ScenarioEvaluationSummary,
    ErrorAnalysisReport,
    ErrorAnalysisReportGenerator,
)
from .robustness import (
    FeatureRobustnessTester,
    ModelStabilityTester,
    ConfidenceValidator,
    RobustnessEvaluationReport,
    RobustnessReportGenerator,
)
from .responsible_ai import (
    BiasAuditor,
    ExplanationAuditor,
    DecisionBoundaryAuditor,
    ResponsibleAIAuditReport,
    ResponsibleAIReportGenerator,
)
from .benchmarking import (
    ExecutionBenchmarkRunner,
    MemoryBenchmarkRunner,
    ThroughputBenchmarkRunner,
    SystemEnvironmentSpecs,
    PerformanceBenchmarkReport,
    BenchmarkReportGenerator,
)

__all__ = [
    "AuditFinding",
    "ArchitectureAuditReport",
    "SystemArchitectureAuditor",
    "PipelineStageStatus",
    "StageExecutionRecord",
    "UnifiedPipelineInput",
    "UnifiedPipelineResult",
    "PharmaLeadPipelineOrchestrator",
    "PipelineValidator",
    "PipelineValidationSummaryReport",
    "PipelineReportGenerator",
    "RedTeamTestCase",
    "get_all_red_team_cases",
    "InputRobustnessTester",
    "DocumentAttackTester",
    "ManipulationTester",
    "RedTeamTestExecutionResult",
    "RedTeamAuditReport",
    "RedTeamEvaluator",
    "FalsePositiveAnalyzer",
    "FalseNegativeAnalyzer",
    "ScenarioEvaluator",
    "ScenarioEvaluationSummary",
    "ErrorAnalysisReport",
    "ErrorAnalysisReportGenerator",
    "FeatureRobustnessTester",
    "ModelStabilityTester",
    "ConfidenceValidator",
    "RobustnessEvaluationReport",
    "RobustnessReportGenerator",
    "BiasAuditor",
    "ExplanationAuditor",
    "DecisionBoundaryAuditor",
    "ResponsibleAIAuditReport",
    "ResponsibleAIReportGenerator",
    "ExecutionBenchmarkRunner",
    "MemoryBenchmarkRunner",
    "ThroughputBenchmarkRunner",
    "SystemEnvironmentSpecs",
    "PerformanceBenchmarkReport",
    "BenchmarkReportGenerator",
]
