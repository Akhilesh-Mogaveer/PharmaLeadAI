"""Inference engine and visualization utilities for Document Intelligence.

Performs forward inference on single document images, maps predicted tokens back
to visual bounding boxes, and constructs structured key-value JSON outputs.
"""

from __future__ import annotations
import os
import json
from pathlib import Path
from typing import Dict, List, Any, Optional, Tuple, Union
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import torch

from .preprocessing import (
    normalize_bbox,
    unnormalize_bbox,
    prepare_model_inputs,
    ID2LABEL,
    LABEL2ID,
)


ENTITY_COLORS = {
    "HEADER": "#2563EB",   # Vibrant Blue
    "QUESTION": "#D97706", # Amber / Orange
    "ANSWER": "#059669",   # Emerald Green
    "OTHER": "#9CA3AF",    # Neutral Grey
}


def predict_document(
    image: Union[str, Path, Image.Image],
    words: List[str],
    boxes: List[List[int]],
    model: Any,
    tokenizer: Any,
    device: Optional[Union[str, torch.device]] = None,
    id2label: Optional[Dict[int, str]] = None,
) -> Dict[str, Any]:
    """Run inference on a document given its image, word tokens, and 2D bounding boxes."""
    if id2label is None:
        id2label = ID2LABEL

    # Load image if file path is provided
    if isinstance(image, (str, Path)):
        img_obj = Image.open(image).convert("RGB")
    else:
        img_obj = image.convert("RGB")

    width, height = img_obj.size

    # Prepare input representation
    sample = {
        "words": words,
        "boxes": boxes,
        "labels": ["O"] * len(words),  # Dummy labels for inference
        "width": width,
        "height": height,
    }

    encoded = prepare_model_inputs(
        sample,
        tokenizer,
        max_seq_length=512,
        pad_to_max_length=True,
    )

    if device is None:
        device = next(model.parameters()).device

    input_ids = torch.tensor([encoded["input_ids"]], dtype=torch.long, device=device)
    bbox = torch.tensor([encoded["bbox"]], dtype=torch.long, device=device)
    attention_mask = torch.tensor([encoded["attention_mask"]], dtype=torch.long, device=device)
    token_type_ids = torch.tensor([encoded["token_type_ids"]], dtype=torch.long, device=device)

    model.eval()
    with torch.no_grad():
        outputs = model(
            input_ids=input_ids,
            bbox=bbox,
            attention_mask=attention_mask,
            token_type_ids=token_type_ids,
        )

        logits = outputs.logits.squeeze(0)  # Shape: (seq_len, num_labels)
        probabilities = torch.softmax(logits, dim=-1)
        predictions = torch.argmax(logits, dim=-1).cpu().numpy()
        confidences = torch.max(probabilities, dim=-1).values.cpu().numpy()

    # Align predictions back to words
    # Tokens include [CLS], subwords, [SEP], [PAD]
    predicted_tokens = []
    seq_input_ids = encoded["input_ids"]
    seq_bboxes = encoded["bbox"]

    for idx, (token_id, pred_id, conf, box) in enumerate(zip(seq_input_ids, predictions, confidences, seq_bboxes)):
        token_str = tokenizer.convert_ids_to_tokens(token_id)
        if token_str in ("[CLS]", "[SEP]", "[PAD]"):
            continue

        raw_label = id2label.get(int(pred_id), "O")
        # Unnormalize box to original pixel space
        pixel_box = unnormalize_bbox(box, width, height)

        predicted_tokens.append({
            "token": token_str,
            "label": raw_label,
            "confidence": round(float(conf), 4),
            "normalized_box": box,
            "pixel_box": pixel_box,
        })

    structured_output = format_predictions_as_json(predicted_tokens)

    return {
        "width": width,
        "height": height,
        "tokens": predicted_tokens,
        "structured": structured_output,
    }


def format_predictions_as_json(predicted_tokens: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Aggregate token predictions into structured semantic entities and question-answer sets."""
    headers: List[Dict[str, Any]] = []
    questions: List[Dict[str, Any]] = []
    answers: List[Dict[str, Any]] = []
    other: List[Dict[str, Any]] = []

    current_entity: Optional[Dict[str, Any]] = None

    for item in predicted_tokens:
        label = item["label"]
        token = item["token"]
        # Handle subword ## prefix
        clean_text = token[2:] if token.startswith("##") else " " + token

        if label == "O":
            if current_entity:
                current_entity["text"] = current_entity["text"].strip()
                _append_entity(current_entity, headers, questions, answers, other)
                current_entity = None
            continue

        prefix = label[:2]
        category = label[2:]

        if prefix == "B-" or current_entity is None or current_entity["category"] != category:
            if current_entity:
                current_entity["text"] = current_entity["text"].strip()
                _append_entity(current_entity, headers, questions, answers, other)

            current_entity = {
                "category": category,
                "text": clean_text,
                "confidence": item["confidence"],
                "box": item["pixel_box"],
            }
        else:
            # I- tag: extend current entity
            current_entity["text"] += clean_text
            # Expand bounding box enclosing rectangle
            cb = current_entity["box"]
            nb = item["pixel_box"]
            current_entity["box"] = [
                min(cb[0], nb[0]),
                min(cb[1], nb[1]),
                max(cb[2], nb[2]),
                max(cb[3], nb[3]),
            ]

    if current_entity:
        current_entity["text"] = current_entity["text"].strip()
        _append_entity(current_entity, headers, questions, answers, other)

    # Heuristic spatial pair matching between Questions and Answers
    # Matches each Question with the closest Answer immediately below or to the right
    qa_pairs = _pair_questions_and_answers(questions, answers)

    return {
        "headers": [h["text"] for h in headers],
        "questions": [q["text"] for q in questions],
        "answers": [a["text"] for a in answers],
        "question_answer_pairs": qa_pairs,
        "entities": {
            "headers": headers,
            "questions": questions,
            "answers": answers,
        },
    }


def _append_entity(
    entity: Dict[str, Any],
    headers: List[Dict[str, Any]],
    questions: List[Dict[str, Any]],
    answers: List[Dict[str, Any]],
    other: List[Dict[str, Any]],
) -> None:
    cat = entity["category"]
    if cat == "HEADER":
        headers.append(entity)
    elif cat == "QUESTION":
        questions.append(entity)
    elif cat == "ANSWER":
        answers.append(entity)
    else:
        other.append(entity)


def _pair_questions_and_answers(
    questions: List[Dict[str, Any]],
    answers: List[Dict[str, Any]],
) -> List[Dict[str, str]]:
    """Heuristic nearest-neighbor pairing based on geometric proximity."""
    pairs = []
    used_answers = set()

    for q in questions:
        q_box = q["box"]
        q_center_x = (q_box[0] + q_box[2]) / 2
        q_center_y = (q_box[1] + q_box[3]) / 2

        best_a = None
        min_distance = float("inf")
        best_idx = -1

        for a_idx, a in enumerate(answers):
            if a_idx in used_answers:
                continue
            a_box = a["box"]
            a_center_x = (a_box[0] + a_box[2]) / 2
            a_center_y = (a_box[1] + a_box[3]) / 2

            # Candidate answer must be to the right or below question
            dx = a_center_x - q_center_x
            dy = a_center_y - q_center_y

            if dx >= -20 and dy >= -10:
                dist = np.sqrt(dx**2 + dy**2)
                if dist < min_distance:
                    min_distance = dist
                    best_a = a
                    best_idx = a_idx

        if best_a and min_distance < 300:
            used_answers.add(best_idx)
            pairs.append({
                "question": q["text"],
                "answer": best_a["text"],
            })

    return pairs


def visualize_predictions(
    image: Image.Image,
    predicted_tokens: List[Dict[str, Any]],
    save_path: Optional[str] = None,
) -> Image.Image:
    """Draw predicted bounding boxes and entity labels over document image."""
    annotated = image.copy().convert("RGB")
    draw = ImageDraw.Draw(annotated)

    for item in predicted_tokens:
        label = item["label"]
        if label == "O":
            continue

        box = item["pixel_box"]
        cat = label[2:] if label.startswith(("B-", "I-")) else label
        color = ENTITY_COLORS.get(cat, "#3B82F6")

        # Draw rectangle
        draw.rectangle(box, outline=color, width=2)

        # Draw label text if box has room
        if box[3] - box[1] > 10:
            draw.text((box[0], max(0, box[1] - 12)), label, fill=color)

    if save_path:
        os.makedirs(os.path.dirname(save_path), exist_ok=True)
        annotated.save(save_path)

    return annotated
