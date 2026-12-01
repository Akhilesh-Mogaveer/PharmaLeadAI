"""Phase 5 Adapter: Inquiry Intelligence & AI Sales Intelligence.

Connects backend Copilot and inquiry analysis workflows directly to:
- `AI.src.inquiry_intelligence.service.InquiryIntelligenceService`
- `AI.src.sales_intelligence.service.SalesIntelligenceService`
"""
from __future__ import annotations

from typing import Any, Dict, List, Optional

from app.ai_adapters.runtime import ensure_ai_sys_path, get_ai_runtime, utc_iso_now
from app.ai_adapters.schema_adapters import lead_orm_to_ai_lead_record
from app.models.crm import Lead

ensure_ai_sys_path()

from AI.src.inquiry_intelligence.service import InquiryIntelligenceService  # noqa: E402
from AI.src.lead_qualification.service import LeadQualificationService  # noqa: E402
from AI.src.lead_verification.verification_service import LeadVerificationService  # noqa: E402
from AI.src.sales_intelligence.schemas import EmailDraftType  # noqa: E402
from AI.src.sales_intelligence.service import SalesIntelligenceService  # noqa: E402


def analyze_inquiry_with_ai(raw_text: str, inquiry_id: Optional[str] = None) -> Dict[str, Any]:
    """Run AI Phase 5 InquiryIntelligenceService on raw customer inquiry text."""
    runtime = get_ai_runtime()

    def _factory() -> InquiryIntelligenceService:
        return InquiryIntelligenceService()

    def _run() -> Dict[str, Any]:
        svc: InquiryIntelligenceService = runtime.get_or_create_service("phase5_inquiry", _factory)
        res = svc.analyze_inquiry(raw_text=raw_text, inquiry_id=inquiry_id)
        return {
            **res.model_dump(),
            "source_service": "AI.src.inquiry_intelligence.service",
            "model_version": "phase5-inquiry-v1.0",
            "is_fallback": False,
            "evaluated_at": utc_iso_now(),
        }

    result, err, elapsed_ms = runtime.run_with_timeout("phase5_analyze_inquiry", _run, timeout_seconds=8.0)
    if result is not None:
        result["elapsed_ms"] = elapsed_ms
        return result

    return {
        "inquiry_id": inquiry_id or "INQ-FALLBACK",
        "raw_text": raw_text,
        "missing_fields": [],
        "source_service": "backend_fallback_inquiry",
        "model_version": "fallback-v1",
        "is_fallback": True,
        "fallback_reason": err,
        "elapsed_ms": elapsed_ms,
        "evaluated_at": utc_iso_now(),
    }


def generate_sales_intelligence_for_lead(
    lead: Lead,
    draft_type: str = "meeting_confirmation",
    question: Optional[str] = None,
    interaction_history: Optional[List[str]] = None,
    include_email_draft: bool = True,
) -> Dict[str, Any]:
    """Run AI Phase 5 SalesIntelligenceService for summary, meeting brief, recommendations, draft, and Q&A."""
    runtime = get_ai_runtime()

    def _sales_factory() -> SalesIntelligenceService:
        return SalesIntelligenceService()

    def _qual_factory() -> LeadQualificationService:
        return LeadQualificationService()

    def _ver_factory() -> LeadVerificationService:
        return LeadVerificationService()

    def _run() -> Dict[str, Any]:
        sales_svc: SalesIntelligenceService = runtime.get_or_create_service("phase5_sales", _sales_factory)
        qual_svc: LeadQualificationService = runtime.get_or_create_service("phase2_qualification", _qual_factory)
        ver_svc: LeadVerificationService = runtime.get_or_create_service("phase3_verification", _ver_factory)

        lead_record = lead_orm_to_ai_lead_record(lead)
        qual_res = qual_svc.qualify_lead(lead_record)
        ver_res = ver_svc.verify_lead(lead_record)

        inquiry_analysis = None
        if lead.notes and len(lead.notes.strip()) >= 10:
            inq_svc: InquiryIntelligenceService = runtime.get_or_create_service(
                "phase5_inquiry", lambda: InquiryIntelligenceService()
            )
            inquiry_analysis = inq_svc.analyze_inquiry(lead.notes)

        summary = sales_svc.generate_lead_summary(
            lead=lead_record,
            qualification_result=qual_res,
            verification_result=ver_res,
            inquiry_analysis=inquiry_analysis,
        )
        brief = sales_svc.prepare_meeting_brief(
            lead=lead_record,
            qualification_result=qual_res,
            verification_result=ver_res,
            inquiry_analysis=inquiry_analysis,
            recorded_interactions=interaction_history,
        )
        recommendations = sales_svc.get_followup_recommendations(
            lead=lead_record,
            qualification_result=qual_res,
            verification_result=ver_res,
            inquiry_analysis=inquiry_analysis,
        )

        email_draft_data = None
        if include_email_draft:
            dt_enum = (
                EmailDraftType(draft_type)
                if draft_type in {e.value for e in EmailDraftType}
                else EmailDraftType.MEETING_CONFIRMATION
            )
            draft = sales_svc.generate_email_draft(
                draft_type=dt_enum,
                lead=lead_record,
                inquiry_analysis=inquiry_analysis,
                product_name=lead.product_interest,
            )
            email_draft_data = draft.model_dump()

        grounded_answer = None
        if question:
            ans = sales_svc.answer_grounded_query(
                question=question,
                lead=lead_record,
                inquiry_analysis=inquiry_analysis,
                interaction_history=interaction_history,
            )
            grounded_answer = ans.model_dump()

        return {
            "lead_id": lead.id,
            "lead_code": lead.lead_code,
            "summary": summary.model_dump(),
            "meeting_brief": brief.model_dump(),
            "followup_recommendations": [r.model_dump() for r in recommendations],
            "email_draft": email_draft_data,
            "grounded_answer": grounded_answer,
            "inquiry_analysis": inquiry_analysis.model_dump() if inquiry_analysis else None,
            "source_service": "AI.src.sales_intelligence.service",
            "model_version": "phase5-sales-nlp-v1.0",
            "input_reference": lead.id,
            "is_fallback": False,
            "generated_at": utc_iso_now(),
        }

    result, err, elapsed_ms = runtime.run_with_timeout("phase5_sales_intelligence", _run, timeout_seconds=10.0)
    if result is not None:
        result["elapsed_ms"] = elapsed_ms
        return result

    return {
        "lead_id": lead.id,
        "is_fallback": True,
        "fallback_reason": err,
        "source_service": "backend_fallback_sales_nlp",
        "elapsed_ms": elapsed_ms,
        "generated_at": utc_iso_now(),
    }
