"""Rule-based and heuristic document classification for pharmaceutical business documents.

Classifies incoming files into specific categories prior to applying tailored extraction rules:
Business cards, hospital inquiries, RFQ/tenders, distributor forms, procurement requisitions, etc.
"""

from __future__ import annotations
import re
from typing import Tuple, Dict, Any, Optional

from .schemas import DocumentCategory

CATEGORY_PATTERNS = {
    DocumentCategory.RFQ_TENDER: [
        r"\btender\b",
        r"\brfq\b",
        r"\brfp\b",
        r"\bnotice\s+inviting\s+tender\b",
        r"\bnit\s+no\b",
        r"\bbid\s+document\b",
        r"\brate\s+contract\b",
        r"\bprocurement\s+tender\b",
        r"\be-tender\b",
    ],
    DocumentCategory.HOSPITAL_PROCUREMENT: [
        r"\bpurchase\s+order\b",
        r"\bpurchase\s+requisition\b",
        r"\bprocurement\s+department\b",
        r"\bhospital\s+store\b",
        r"\bcentral\s+pharmacy\s+indent\b",
        r"\bformulary\s+committee\b",
        r"\bmaterial\s+management\b",
        r"\bindent\s+form\b",
    ],
    DocumentCategory.DIAGNOSTIC_INQUIRY: [
        r"\bpathology\s+lab\b",
        r"\bdiagnostic\s+center\b",
        r"\bdiagnostic\s+inquiry\b",
        r"\bbiomarker\b",
        r"\bimmunoassay\b",
        r"\belisa\s+kit\b",
        r"\bmolecular\s+diagnostics\b",
        r"\bclinical\s+chemistry\b",
        r"\blaboratory\s+reagents\b",
    ],
    DocumentCategory.DISTRIBUTOR_REGISTRATION: [
        r"\bdistributor\s+registration\b",
        r"\bdealer\s+application\b",
        r"\bwholesale\s+drug\s+license\b",
        r"\bstockist\b",
        r"\bc&f\s+agent\b",
        r"\bdistribution\s+agreement\b",
        r"\bgst\s+certificate\b",
        r"\bdl\s+no\b",
    ],
    DocumentCategory.CONFERENCE_LEAD_FORM: [
        r"\bbooth\s+inquiry\b",
        r"\bcongress\s+lead\b",
        r"\bapicon\b",
        r"\basco\s+india\b",
        r"\bdelegate\s+inquiry\b",
        r"\bsymposium\b",
        r"\bmedical\s+conference\b",
        r"\bexhibition\s+stall\b",
    ],
    DocumentCategory.BUSINESS_CARD: [
        r"\bvisiting\s+card\b",
        r"\bbusiness\s+card\b",
        r"\bdr\.\s+[a-z]+",
        r"\bmbbs\b",
        r"\bmd\s*\([a-z\s]+\)",
        r"\bdnb\b",
        r"\bhead\s+of\s+department\b",
        r"\bconsultant\s+physician\b",
    ],
    DocumentCategory.HOSPITAL_INQUIRY: [
        r"\bhospital\s+inquiry\b",
        r"\bclinical\s+inquiry\b",
        r"\bhospital\s+formulary\b",
        r"\bbed\s+capacity\b",
        r"\bmultispecialty\s+hospital\b",
        r"\bipd\b",
        r"\bopd\b",
    ],
    DocumentCategory.PURCHASE_INQUIRY: [
        r"\bquotation\s+request\b",
        r"\bprice\s+quote\b",
        r"\bcommercial\s+proposal\b",
        r"\bannual\s+requirement\b",
        r"\bbulk\s+purchase\b",
    ],
}


def classify_document(
    text: str,
    filename: Optional[str] = None,
    file_extension: Optional[str] = None,
    page_count: int = 1,
) -> Tuple[DocumentCategory, float]:
    """Classify document category using structural heuristics and domain terminology."""
    ext = (file_extension or "").lower().strip()
    if filename and not ext:
        ext = filename.split(".")[-1].lower() if "." in filename else ""

    # 1. Direct Tabular Check
    if ext in ("csv", "xlsx", "xls"):
        return DocumentCategory.SPREADSHEET_IMPORT, 1.0

    lower_text = text.lower()
    fn_lower = (filename or "").lower()

    # Check for filename hints
    if "card" in fn_lower or "visiting" in fn_lower:
        return DocumentCategory.BUSINESS_CARD, 0.90
    if "tender" in fn_lower or "rfq" in fn_lower:
        return DocumentCategory.RFQ_TENDER, 0.92
    if "distributor" in fn_lower:
        return DocumentCategory.DISTRIBUTOR_REGISTRATION, 0.90
    if "procurement" in fn_lower or "po" in fn_lower:
        return DocumentCategory.HOSPITAL_PROCUREMENT, 0.90

    # 2. Check for Business Card layout markers (concise text with HCP titles)
    words = lower_text.split()
    if len(words) < 55 and any(t in lower_text for t in ["dr.", "doctor", "consultant", "mbbs", "md", "director"]):
        return DocumentCategory.BUSINESS_CARD, 0.88

    # 3. Match against Domain Regex Patterns
    category_matches: Dict[DocumentCategory, int] = {}
    for cat, patterns in CATEGORY_PATTERNS.items():
        score = 0
        for pat in patterns:
            if re.search(pat, lower_text):
                score += 1
        if score > 0:
            category_matches[cat] = score

    if category_matches:
        best_cat = max(category_matches.items(), key=lambda kv: kv[1])
        conf = min(0.95, 0.60 + (best_cat[1] * 0.10))
        return best_cat[0], conf

    # Default fallback
    return DocumentCategory.GENERAL_DOCUMENT, 0.60
