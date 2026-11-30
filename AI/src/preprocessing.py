"""Preprocessing, coordinate normalization, and dataset tokenization for LayoutLM.

Normalizes 2D bounding boxes to the range [0, 1000] and maps word-level labels
to subword tokens using standard BIO alignment.
"""

from __future__ import annotations
from typing import List, Dict, Any, Tuple, Optional
import torch
from torch.utils.data import Dataset
from transformers import PreTrainedTokenizerFast, LayoutLMTokenizerFast, BertTokenizerFast


# Standard FUNSD 7-class BIO schema
DEFAULT_LABELS = [
    "O",
    "B-HEADER",
    "I-HEADER",
    "B-QUESTION",
    "I-QUESTION",
    "B-ANSWER",
    "I-ANSWER",
]

LABEL2ID = {lbl: i for i, lbl in enumerate(DEFAULT_LABELS)}
ID2LABEL = {i: lbl for i, lbl in enumerate(DEFAULT_LABELS)}


def normalize_bbox(
    box: List[int],
    width: int,
    height: int,
    target_scale: int = 1000,
) -> List[int]:
    """Normalize bounding box [x0, y0, x1, y1] to [0, target_scale].
    
    Clamps values to [0, target_scale] to prevent out-of-vocabulary coordinate errors.
    """
    if width <= 0 or height <= 0:
        return [0, 0, 0, 0]

    x0 = int(round((box[0] / width) * target_scale))
    y0 = int(round((box[1] / height) * target_scale))
    x1 = int(round((box[2] / width) * target_scale))
    y1 = int(round((box[3] / height) * target_scale))

    # Defensive clamping
    x0 = max(0, min(target_scale, x0))
    y0 = max(0, min(target_scale, y0))
    x1 = max(0, min(target_scale, x1))
    y1 = max(0, min(target_scale, y1))

    # Ensure box coordinates are ordered
    if x1 < x0:
        x0, x1 = x1, x0
    if y1 < y0:
        y0, y1 = y1, y0

    return [x0, y0, x1, y1]


def unnormalize_bbox(
    box: List[int],
    width: int,
    height: int,
    source_scale: int = 1000,
) -> List[int]:
    """Convert normalized [0, 1000] coordinates back to original image pixel coordinates."""
    x0 = int(round((box[0] * width) / source_scale))
    y0 = int(round((box[1] * height) / source_scale))
    x1 = int(round((box[2] * width) / source_scale))
    y1 = int(round((box[3] * height) / source_scale))
    return [x0, y0, x1, y1]


def prepare_model_inputs(
    sample: Dict[str, Any],
    tokenizer: Any,
    max_seq_length: int = 512,
    pad_to_max_length: bool = True,
    label2id: Optional[Dict[str, int]] = None,
) -> Dict[str, Any]:
    """Tokenize words, align subword bounding boxes, and assign subword BIO labels.
    
    Subword tokens for a word inherit the normalized word box.
    First subword receives the word BIO label; subsequent subwords inherit the I- label or -100.
    """
    if label2id is None:
        label2id = LABEL2ID

    words = sample.get("words", [])
    raw_boxes = sample.get("boxes", [])
    word_labels = sample.get("labels", [])
    width = sample.get("width", 1000)
    height = sample.get("height", 1000)

    # Normalize boxes to [0, 1000]
    normalized_boxes = [normalize_bbox(b, width, height) for b in raw_boxes]

    token_boxes: List[List[int]] = []
    token_labels: List[int] = []
    token_words: List[str] = []

    # CLS token representation
    cls_box = [0, 0, 0, 0]
    token_boxes.append(cls_box)
    token_labels.append(-100)  # Ignore index in loss calculation

    input_tokens = [tokenizer.cls_token if hasattr(tokenizer, "cls_token") else "[CLS]"]

    for word, box, label in zip(words, normalized_boxes, word_labels):
        subwords = tokenizer.tokenize(word)
        if not subwords:
            continue

        label_id = label2id.get(label, label2id["O"])

        for i, subword in enumerate(subwords):
            input_tokens.append(subword)
            token_boxes.append(box)

            # Assign label: First subword gets the entity label, subsequent get -100 or I- tag
            if i == 0:
                token_labels.append(label_id)
            else:
                # If original label was B-XYZ, change subsequent subwords to I-XYZ
                if label.startswith("B-"):
                    i_label = "I-" + label[2:]
                    subword_label_id = label2id.get(i_label, label_id)
                else:
                    subword_label_id = label_id
                token_labels.append(subword_label_id)

    # Truncate to max_seq_length - 1 to leave room for SEP token
    if len(input_tokens) > max_seq_length - 1:
        input_tokens = input_tokens[: max_seq_length - 1]
        token_boxes = token_boxes[: max_seq_length - 1]
        token_labels = token_labels[: max_seq_length - 1]

    # Add SEP token
    input_tokens.append(tokenizer.sep_token if hasattr(tokenizer, "sep_token") else "[SEP]")
    token_boxes.append([1000, 1000, 1000, 1000])
    token_labels.append(-100)

    # Convert tokens to input_ids
    input_ids = tokenizer.convert_tokens_to_ids(input_tokens)
    attention_mask = [1] * len(input_ids)
    token_type_ids = [0] * len(input_ids)

    # Padding if requested
    if pad_to_max_length:
        pad_token_id = tokenizer.pad_token_id if hasattr(tokenizer, "pad_token_id") and tokenizer.pad_token_id is not None else 0
        pad_length = max_seq_length - len(input_ids)
        if pad_length > 0:
            input_ids.extend([pad_token_id] * pad_length)
            attention_mask.extend([0] * pad_length)
            token_type_ids.extend([0] * pad_length)
            token_boxes.extend([[0, 0, 0, 0]] * pad_length)
            token_labels.extend([-100] * pad_length)

    return {
        "input_ids": input_ids,
        "bbox": token_boxes,
        "attention_mask": attention_mask,
        "token_type_ids": token_type_ids,
        "labels": token_labels,
    }


class FUNSDDataset(Dataset):
    """PyTorch Dataset wrapper for the FUNSD Document Intelligence samples."""

    def __init__(
        self,
        samples: List[Dict[str, Any]],
        tokenizer: Any,
        max_seq_length: int = 512,
        label2id: Optional[Dict[str, int]] = None,
    ):
        self.samples = samples
        self.tokenizer = tokenizer
        self.max_seq_length = max_seq_length
        self.label2id = label2id or LABEL2ID

    def __len__(self) -> int:
        return len(self.samples)

    def __getitem__(self, idx: int) -> Dict[str, torch.Tensor]:
        sample = self.samples[idx]
        encoded = prepare_model_inputs(
            sample,
            self.tokenizer,
            max_seq_length=self.max_seq_length,
            label2id=self.label2id,
        )

        return {
            "input_ids": torch.tensor(encoded["input_ids"], dtype=torch.long),
            "bbox": torch.tensor(encoded["bbox"], dtype=torch.long),
            "attention_mask": torch.tensor(encoded["attention_mask"], dtype=torch.long),
            "token_type_ids": torch.tensor(encoded["token_type_ids"], dtype=torch.long),
            "labels": torch.tensor(encoded["labels"], dtype=torch.long),
        }
