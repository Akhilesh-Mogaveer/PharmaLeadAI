"""Backend-to-AI Service Adapters for PharmaLead AI (Phases 1-9)."""

from app.ai_adapters.document_adapter import (
    extract_text_with_document_ai,
    process_document_file_with_ai,
)
from app.ai_adapters.lead_intelligence_adapter import (
    analyze_lead_evidence_gaps_with_ai,
    detect_duplicates_with_ai,
    normalize_lead_inputs_with_ai,
)
from app.ai_adapters.monitoring_adapter import (
    detect_lead_drift_with_ai,
    evaluate_monitoring_performance_with_ai,
    ingest_prediction_feedback_with_ai,
)
from app.ai_adapters.predictive_ml_adapter import (
    predict_lead_conversion_with_ai,
    rank_leads_with_ai,
)
from app.ai_adapters.qualification_adapter import qualify_lead_with_ai
from app.ai_adapters.risk_intelligence_adapter import screen_lead_risk_with_ai
from app.ai_adapters.runtime import AIModelRuntime, ensure_ai_sys_path, get_ai_runtime
from app.ai_adapters.sales_nlp_adapter import (
    analyze_inquiry_with_ai,
    generate_sales_intelligence_for_lead,
)
from app.ai_adapters.verification_adapter import verify_lead_with_ai

__all__ = [
    "AIModelRuntime",
    "ensure_ai_sys_path",
    "get_ai_runtime",
    "normalize_lead_inputs_with_ai",
    "detect_duplicates_with_ai",
    "analyze_lead_evidence_gaps_with_ai",
    "qualify_lead_with_ai",
    "verify_lead_with_ai",
    "extract_text_with_document_ai",
    "process_document_file_with_ai",
    "analyze_inquiry_with_ai",
    "generate_sales_intelligence_for_lead",
    "predict_lead_conversion_with_ai",
    "rank_leads_with_ai",
    "ingest_prediction_feedback_with_ai",
    "evaluate_monitoring_performance_with_ai",
    "detect_lead_drift_with_ai",
    "screen_lead_risk_with_ai",
]
