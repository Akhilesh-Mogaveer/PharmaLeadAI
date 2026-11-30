"""Layout-aware extraction adapter reusing existing LayoutLM and Q&A pairing.

Maps 2D word tokens and bounding boxes to semantic LayoutLM entities (HEADER, QUESTION, ANSWER)
and extracts structured Question-Answer key-value pairs.
"""

from __future__ import annotations
import re
from typing import Dict, List, Any, Optional, Tuple
from PIL import Image

from ..inference import format_predictions_as_json, _pair_questions_and_answers
from .schemas import RawDocumentPage

# Common label regexes for key-value extraction fallback
LABEL_SEPARATORS = [r":", r" - ", r" = ", r"\t"]


def extract_key_value_pairs_heuristic(text: str) -> List[Dict[str, str]]:
    """Extract key-value pairs from text lines using delimiter and spatial heuristics."""
    pairs: List[Dict[str, str]] = []
    lines = text.splitlines()

    for line in lines:
        line_clean = line.strip()
        if not line_clean:
            continue

        for sep in [":", " - "]:
            if sep in line_clean:
                parts = line_clean.split(sep, 1)
                key = parts[0].strip()
                val = parts[1].strip()
                # A good key is relatively concise (1-5 words)
                if key and val and len(key.split()) <= 6:
                    pairs.append({"question": key, "answer": val})
                break

    return pairs


def extract_layout_elements(
    page: RawDocumentPage,
    model: Optional[Any] = None,
    tokenizer: Optional[Any] = None,
    device: Optional[Any] = None,
) -> Dict[str, Any]:
    """Extract structured layout elements (headers, question-answer pairs, tables)."""
    # 1. First extract heuristic key-value pairs from the page text
    qa_pairs = extract_key_value_pairs_heuristic(page.text)
    headers: List[str] = []
    answers: List[str] = []

    # If first line looks like a header (uppercase, short, centered)
    lines = [ln.strip() for ln in page.text.splitlines() if ln.strip()]
    if lines and (len(lines[0].split()) <= 8 or lines[0].isupper()):
        headers.append(lines[0])

    # 2. If LayoutLM model and tokenizer are provided, perform deep layout inference
    if model is not None and tokenizer is not None and len(page.words) > 0:
        try:
            from ..inference import predict_document
            # Create synthetic PIL image from page dimensions
            dummy_img = Image.new("RGB", (page.width, page.height), color="white")
            result = predict_document(
                image=dummy_img,
                words=page.words,
                boxes=page.boxes,
                model=model,
                tokenizer=tokenizer,
                device=device,
            )
            structured = result.get("structured", {})
            lm_qa = structured.get("question_answer_pairs", [])
            if lm_qa:
                # Merge LayoutLM pairs with heuristic pairs
                for pair in lm_qa:
                    qa_pairs.append({
                        "question": pair.get("question", ""),
                        "answer": pair.get("answer", ""),
                    })
            if structured.get("headers"):
                headers.extend(structured.get("headers"))
        except Exception:
            # Fall back to heuristic pairs cleanly without failing
            pass

    return {
        "headers": list(dict.fromkeys(headers)),
        "qa_pairs": qa_pairs,
        "text": page.text,
        "words": page.words,
        "boxes": page.boxes,
    }
