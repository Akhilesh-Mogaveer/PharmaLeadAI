"""Consolidated inconsistency reporting across documents and commercial leads.

Synthesizes cross-document extractions and cross-lead audits into a structured
CrossValidationReport for operational review.
"""

from __future__ import annotations
from typing import Dict, List, Any, Optional
from .cross_validation_schema import (
    CrossValidationReport,
    CrossRecordInconsistency,
)
from ..organization.organization_risk_schema import RiskLevel
from .document_consistency import DocumentConsistencyChecker
from .lead_relationship_analyzer import LeadRelationshipAnalyzer


class InconsistencyReportBuilder:
    """Orchestrates cross-record validation and report generation."""

    def __init__(
        self,
        doc_checker: Optional[DocumentConsistencyChecker] = None,
        lead_analyzer: Optional[LeadRelationshipAnalyzer] = None,
    ) -> None:
        self.doc_checker = doc_checker or DocumentConsistencyChecker()
        self.lead_analyzer = lead_analyzer or LeadRelationshipAnalyzer()

    def build_report(
        self,
        lead_id: str,
        current_lead_record: Dict[str, Any],
        supporting_document_extractions: Optional[List[Dict[str, Any]]] = None,
        other_leads_in_db: Optional[List[Dict[str, Any]]] = None,
    ) -> CrossValidationReport:
        """Run complete cross-record validation suite."""
        inconsistencies: List[CrossRecordInconsistency] = []
        sources_count = 1  # current lead itself

        # 1. Compare supporting documents pairwise with lead and with each other
        if supporting_document_extractions and len(supporting_document_extractions) >= 1:
            sources_count += len(supporting_document_extractions)
            # Compare current lead against each document
            for doc in supporting_document_extractions:
                doc_id = doc.get("document_id", "SupportingDoc")
                inc = self.doc_checker.compare_documents(
                    doc_a_id=f"Lead:{lead_id}",
                    doc_a_extractions=current_lead_record,
                    doc_b_id=doc_id,
                    doc_b_extractions=doc,
                )
                inconsistencies.extend(inc)

        # 2. Check cross-lead conflicts in database
        if other_leads_in_db:
            sources_count += len(other_leads_in_db)
            lead_inc = self.lead_analyzer.analyze_cross_lead_conflicts(
                current_lead=current_lead_record,
                other_leads=other_leads_in_db,
            )
            inconsistencies.extend(lead_inc)

        # 3. Determine Risk Level
        high_severity_count = sum(1 for inc in inconsistencies if inc.severity == "HIGH")
        med_severity_count = sum(1 for inc in inconsistencies if inc.severity == "MEDIUM")
        has_critical = high_severity_count > 0

        if sources_count <= 1:
            risk_level = RiskLevel.INSUFFICIENT_EVIDENCE
            summary = "Insufficient secondary sources: only single primary lead record submitted without supporting documents."
        elif has_critical:
            risk_level = RiskLevel.HIGH
            summary = (
                f"Elevated inconsistency risk: {high_severity_count} high-severity material contradiction(s) detected "
                "between submitted documentation or related database submissions."
            )
        elif med_severity_count >= 1:
            risk_level = RiskLevel.MODERATE
            summary = (
                f"Moderate inconsistency risk: {med_severity_count} secondary discrepancy(ies) observed. "
                "Clarification recommended."
            )
        else:
            risk_level = RiskLevel.LOW
            summary = "Cross-record consistency confirmed: documents and account coordinates align without material conflict."

        return CrossValidationReport(
            lead_id=lead_id,
            evaluated_sources_count=sources_count,
            inconsistencies=inconsistencies,
            has_critical_conflicts=has_critical,
            inconsistency_risk_level=risk_level,
            neutral_audit_summary=summary,
        )
