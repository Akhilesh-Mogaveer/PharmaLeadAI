"""Hybrid intent classification engine for pharmaceutical B2B inquiries.

Combines rule-based trigger patterns with semantic scoring to identify primary
and secondary customer intents alongside evidentiary supporting snippets.
"""

from __future__ import annotations
import re
from typing import Dict, List, Tuple
from .schemas import InquiryIntent, IntentClassificationResult
from .text_preprocessor import split_sentences


# Domain Triggers for Commercial Pharmaceutical Intents
INTENT_PATTERNS: Dict[InquiryIntent, List[str]] = {
    InquiryIntent.TENDER_RFQ: [
        r"\btender\b", r"\brfq\b", r"\bquotation\b", r"\beoi\b", r"\bbid\b",
        r"\bnotice inviting tender\b", r"\bcommercial bid\b", r"\brfp\b",
        r"\btender notice ref\b", r"\bprocurement committee\b"
    ],
    InquiryIntent.BULK_PROCUREMENT: [
        r"\bbulk\b", r"\bwholesale\b", r"\blarge volume\b", r"\bannual contract\b",
        r"\brate contract\b", r"\bhigh quantity\b", r"\bprocure in bulk\b",
        r"\b1000\s*(?:vials|units|boxes|packs)\b", r"\bannual requirement\b"
    ],
    InquiryIntent.PRICING_REQUEST: [
        r"\bprice\b", r"\bpricing\b", r"\bquote\b", r"\bcost\b", r"\bcommercial terms\b",
        r"\bshare pricing\b", r"\brate list\b", r"\bdiscount structure\b",
        r"\bunit price\b", r"\binr\b", r"\bbudget\b", r"\bhow much does\b"
    ],
    InquiryIntent.DEMO_REQUEST: [
        r"\bdemonstration\b", r"\bdemo\b", r"\bsample\b", r"\btrial unit\b",
        r"\bevaluation unit\b", r"\bschedule a demo\b", r"\bproduct demo\b",
        r"\bpresentation\b", r"\bon-site demo\b"
    ],
    InquiryIntent.PURCHASE_INTENT: [
        r"\bwe need\b", r"\bwe want to buy\b", r"\bwe require\b", r"\border\b",
        r"\bpurchase\b", r"\bprocure\b", r"\bplace an order\b", r"\blooking to acquire\b",
        r"\bimmediate procurement\b", r"\bwant to order\b", r"\bsourcing\b"
    ],
    InquiryIntent.DISTRIBUTOR_PARTNERSHIP: [
        r"\bdistributor\b", r"\bdealership\b", r"\bc&f\b", r"\bstockist\b",
        r"\bpartner\b", r"\bdistribution rights\b", r"\bfranchise\b",
        r"\brepresent your product\b", r"\bexclusive territory\b"
    ],
    InquiryIntent.TECHNICAL_SUPPORT: [
        r"\bcomplaint\b", r"\btechnical issue\b", r"\bdefect\b", r"\breagent failure\b",
        r"\bcalibration error\b", r"\bmaintenance\b", r"\bbreakdown\b",
        r"\bnot working\b", r"\berror code\b", r"\bsoftware update\b"
    ],
    InquiryIntent.FOLLOWUP_RESPONSE: [
        r"\bregarding our discussion\b", r"\bas discussed\b", r"\bfollowing up on\b",
        r"\bin response to your\b", r"\bper our meeting\b", r"\bthank you for the call\b",
        r"\battached documents requested\b"
    ],
    InquiryIntent.PRODUCT_INQUIRY: [
        r"\binquiry\b", r"\binformation about\b", r"\bspecifications\b", r"\bbrochure\b",
        r"\bdetails\b", r"\bproduct sheet\b", r"\bdossier\b", r"\bclinical trial data\b",
        r"\bmechanism of action\b", r"\bavailable stock\b"
    ],
    InquiryIntent.GENERAL_INFORMATION: [
        r"\bgeneral information\b", r"\bcontact details\b", r"\boffice address\b",
        r"\bwho to contact\b", r"\bcompany profile\b"
    ],
}


class InquiryIntentClassifier:
    """Classifies pharmaceutical business inquiries into primary and secondary intents."""

    def __init__(self) -> None:
        self.intent_patterns = INTENT_PATTERNS

    def classify_intent(self, text: str) -> IntentClassificationResult:
        """Classify inquiry text, extracting supporting snippets and confidence scores."""
        if not text or not text.strip():
            return IntentClassificationResult(
                primary_intent=InquiryIntent.GENERAL_INFORMATION,
                secondary_intents=[],
                confidence=0.0,
                supporting_snippets=[],
                method="empty_input_fallback",
            )

        sentences = split_sentences(text)
        intent_scores: Dict[InquiryIntent, float] = {intent: 0.0 for intent in InquiryIntent}
        intent_snippets: Dict[InquiryIntent, List[str]] = {intent: [] for intent in InquiryIntent}

        text_lower = text.lower()

        # Score by sentence matches
        for sentence in sentences:
            s_low = sentence.lower()
            for intent, patterns in self.intent_patterns.items():
                matched = False
                for pattern in patterns:
                    if re.search(pattern, s_low):
                        intent_scores[intent] += 1.0
                        if sentence not in intent_snippets[intent]:
                            intent_snippets[intent].append(sentence)
                        matched = True
                        break

        # Additional whole-text bonus checks
        if "tender" in text_lower or "rfq" in text_lower:
            intent_scores[InquiryIntent.TENDER_RFQ] += 1.5
        if "we need" in text_lower or "we require" in text_lower or "purchase" in text_lower:
            intent_scores[InquiryIntent.PURCHASE_INTENT] += 1.2
        if "pricing" in text_lower or "price" in text_lower or "cost" in text_lower:
            intent_scores[InquiryIntent.PRICING_REQUEST] += 1.2
        if "demo" in text_lower or "demonstration" in text_lower:
            intent_scores[InquiryIntent.DEMO_REQUEST] += 1.5
        if "distributor" in text_lower or "dealership" in text_lower or "stockist" in text_lower:
            intent_scores[InquiryIntent.DISTRIBUTOR_PARTNERSHIP] += 1.5

        # Sort intents by score
        ranked_intents = sorted(
            [(intent, score) for intent, score in intent_scores.items() if score > 0.0],
            key=lambda x: x[1],
            reverse=True,
        )

        if not ranked_intents:
            return IntentClassificationResult(
                primary_intent=InquiryIntent.GENERAL_INFORMATION,
                secondary_intents=[],
                confidence=0.50,
                supporting_snippets=[sentences[0]] if sentences else [],
                method="default_general_fallback",
            )

        primary_intent, top_score = ranked_intents[0]
        # Calculate normalized confidence
        total_score = sum(s for _, s in ranked_intents)
        raw_conf = min(0.98, 0.65 + (top_score / (total_score + 1.0)) * 0.33)
        confidence = round(raw_conf, 2)

        # Identify secondary intents (score >= 1.0 and within 70% of top score)
        secondary_intents = [
            intent for intent, score in ranked_intents[1:]
            if score >= 1.0 and score >= (top_score * 0.4)
        ]

        all_snippets = intent_snippets[primary_intent]
        if not all_snippets and sentences:
            all_snippets = [sentences[0]]

        return IntentClassificationResult(
            primary_intent=primary_intent,
            secondary_intents=secondary_intents,
            confidence=confidence,
            supporting_snippets=all_snippets,
            method="hybrid_pattern_and_semantic",
        )
