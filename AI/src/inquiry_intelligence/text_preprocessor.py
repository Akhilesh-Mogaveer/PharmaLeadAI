"""Text preprocessing and cleaning utilities for pharmaceutical sales inquiries.

Handles noisy emails, forwarded text artifacts, multiple spaces,
and sentence segmentation for downstream NLP extractors.
"""

from __future__ import annotations
import re
from typing import List, Tuple


EMAIL_HEADER_PATTERNS = [
    r"^From:.*$",
    r"^Sent:.*$",
    r"^To:.*$",
    r"^Subject:.*$",
    r"^Date:.*$",
]

THREAD_CUTOFF_PATTERNS = [
    r"^-+\s*Original Message\s*-+.*$",
    r"^On .* wrote:.*$",
    r"^_{5,}.*$",
]


def clean_inquiry_text(raw_text: str) -> str:
    """Clean inquiry text by removing email headers, quotes, and excessive whitespace."""
    if not raw_text or not raw_text.strip():
        return ""

    lines = raw_text.splitlines()
    filtered_lines: List[str] = []

    for line in lines:
        stripped = line.strip()

        # Stop parsing when hitting previous thread markers
        is_cutoff = any(re.match(pat, stripped, re.IGNORECASE) for pat in THREAD_CUTOFF_PATTERNS)
        if is_cutoff:
            break

        # Skip metadata header lines
        is_header = any(re.match(pat, stripped, re.IGNORECASE) for pat in EMAIL_HEADER_PATTERNS)
        if is_header:
            continue

        # Skip leading empty lines
        if not stripped and not filtered_lines:
            continue

        # Remove quote prefixes (e.g. "> We are looking for...")
        cleaned_line = re.sub(r"^>\s*", "", stripped)
        filtered_lines.append(cleaned_line)

    cleaned = "\n".join(filtered_lines)
    # Collapse 3+ newlines to 2
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)
    # Normalize excessive horizontal whitespace
    cleaned = re.sub(r"[ \t]+", " ", cleaned).strip()
    return cleaned


def split_sentences(text: str) -> List[str]:
    """Segment text into individual sentences while preserving decimal numbers and abbreviations."""
    if not text or not text.strip():
        return []
    # Temporarily mask known abbreviations
    masked = text
    abbrevs = ["Dr.", "Prof.", "Mr.", "Ms.", "Mrs.", "Ltd.", "Inc.", "Pvt.", "INR.", "Rs.", "No.", "vs.", "e.g.", "i.e."]
    for idx, abb in enumerate(abbrevs):
        masked = masked.replace(abb, f"__ABB_{idx}__")

    # Split on terminal punctuation followed by space or newline
    raw_sentences = re.split(r"(?<=[.!?])\s+", masked)

    # Unmask abbreviations
    result: List[str] = []
    for s in raw_sentences:
        unmasked = s
        for idx, abb in enumerate(abbrevs):
            unmasked = unmasked.replace(f"__ABB_{idx}__", abb)
        cleaned = unmasked.strip()
        if cleaned:
            result.append(cleaned)
    return result


def extract_keywords(text: str) -> List[str]:
    """Extract lowercased alphanumeric tokens from text."""
    if not text:
        return []
    tokens = re.findall(r"\b[a-zA-Z0-9_-]+\b", text.lower())
    return tokens
