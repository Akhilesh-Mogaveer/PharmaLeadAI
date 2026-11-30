"""OCR abstraction and word token coordinate extraction.

Extracts text words and 2D spatial bounding boxes [x0, y0, x1, y1] from images
and PDF pages with defensive error handling and fallbacks.
"""

from __future__ import annotations
import io
import os
import re
from pathlib import Path
from typing import List, Tuple, Dict, Any, Union, Optional
from PIL import Image

from .schemas import RawDocumentPage


def extract_tokens_from_text(
    text: str,
    page_width: int = 1000,
    page_height: int = 1000,
    page_number: int = 1,
) -> RawDocumentPage:
    """Generate spatial word tokens and bounding boxes from plain/structured text stream.
    
    Synthesizes realistic 2D bounding boxes based on line index and character offset,
    enabling LayoutLM spatial tokenization even on digitally extracted PDF text.
    """
    lines = text.splitlines()
    words: List[str] = []
    boxes: List[List[int]] = []

    total_lines = max(1, len(lines))
    line_height = min(40, max(15, int(page_height / (total_lines + 5))))
    margin_x = 50
    margin_y = 50

    for line_idx, line in enumerate(lines):
        line_clean = line.strip()
        if not line_clean:
            continue

        line_y0 = margin_y + (line_idx * line_height)
        line_y1 = line_y0 + int(line_height * 0.8)

        # Tokenize by whitespace
        line_words = line_clean.split()
        if not line_words:
            continue

        char_width = min(20, max(8, int((page_width - (2 * margin_x)) / max(1, len(line_clean)))))
        current_x = margin_x

        for w in line_words:
            w_len = len(w)
            w_width = w_len * char_width
            box = [
                current_x,
                line_y0,
                min(page_width - margin_x, current_x + w_width),
                line_y1,
            ]
            words.append(w)
            boxes.append(box)
            current_x += w_width + char_width  # Space between words

    return RawDocumentPage(
        page_number=page_number,
        text=text,
        words=words,
        boxes=boxes,
        width=page_width,
        height=page_height,
    )


def extract_page_from_image(
    image: Union[str, Path, Image.Image],
    page_number: int = 1,
    provided_text: Optional[str] = None,
) -> RawDocumentPage:
    """Extract spatial word tokens from an image or image file."""
    if isinstance(image, (str, Path)):
        img = Image.open(image).convert("RGB")
    else:
        img = image.convert("RGB")

    width, height = img.size

    # If text is explicitly provided or pre-extracted via OCR
    if provided_text:
        return extract_tokens_from_text(
            text=provided_text,
            page_width=width,
            page_height=height,
            page_number=page_number,
        )

    # Simple image heuristic: check if pytesseract is installed, otherwise fallback safely
    try:
        import pytesseract  # type: ignore
        data = pytesseract.image_to_data(img, output_type=pytesseract.Output.DICT)
        words: List[str] = []
        boxes: List[List[int]] = []
        text_lines: List[str] = []

        n_boxes = len(data["text"])
        for i in range(n_boxes):
            w = data["text"][i].strip()
            if w:
                x = data["left"][i]
                y = data["top"][i]
                w_box = data["width"][i]
                h_box = data["height"][i]
                words.append(w)
                boxes.append([x, y, x + w_box, y + h_box])
                text_lines.append(w)

        return RawDocumentPage(
            page_number=page_number,
            text=" ".join(text_lines),
            words=words,
            boxes=boxes,
            width=width,
            height=height,
        )
    except Exception:
        # Fallback without pytesseract: generate dummy spatial layout
        return extract_tokens_from_text(
            text=f"Document Page {page_number}",
            page_width=width,
            page_height=height,
            page_number=page_number,
        )
