"""Data loading and parsing utilities for the FUNSD dataset.

Supports both the native directory layout (AI/data/dataset/training_data)
and the proposed standardized layout (AI/datasets/FUNSD/) without mutating files.
"""

from __future__ import annotations
import os
import json
from pathlib import Path
from typing import Dict, List, Any, Optional, Tuple
from PIL import Image


DEFAULT_DATASET_PATHS = [
    Path("AI/data/dataset"),
    Path("data/dataset"),
    Path("AI/datasets/FUNSD"),
    Path("datasets/FUNSD"),
    Path("../data/dataset"),
]


def resolve_funsd_root(custom_path: Optional[str | Path] = None) -> Path:
    """Resolve the root directory of the FUNSD dataset."""
    if custom_path:
        p = Path(custom_path)
        if p.exists():
            return p

    for candidate in DEFAULT_DATASET_PATHS:
        if candidate.exists():
            return candidate

    raise FileNotFoundError(
        f"FUNSD dataset directory not found. Checked: {[str(p) for p in DEFAULT_DATASET_PATHS]}"
    )


def get_split_paths(
    split: str = "training_data",
    root_dir: Optional[str | Path] = None,
) -> Tuple[Path, Path]:
    """Return the (images_dir, annotations_dir) paths for a given split.
    
    Accepts 'train', 'training', 'training_data', 'test', 'testing', 'testing_data'.
    """
    root = resolve_funsd_root(root_dir)
    
    # Normalize split name
    if split in ("train", "training", "training_data"):
        split_dir = "training_data"
    elif split in ("test", "testing", "testing_data"):
        split_dir = "testing_data"
    else:
        raise ValueError(f"Unknown split: {split}. Expected 'training_data' or 'testing_data'.")

    # Native structure: root / split_dir / images and annotations
    candidate_split = root / split_dir
    if candidate_split.exists():
        img_dir = candidate_split / "images"
        ann_dir = candidate_split / "annotations"
        if img_dir.exists() and ann_dir.exists():
            return img_dir, ann_dir

    # Standardized flat structure fallback: root / images and root / annotations
    if (root / "images").exists() and (root / "annotations").exists():
        return root / "images", root / "annotations"

    raise FileNotFoundError(
        f"Could not locate image and annotation folders for split '{split}' under {root}."
    )


def load_funsd_sample(
    sample_id: str,
    images_dir: str | Path,
    annotations_dir: str | Path,
) -> Dict[str, Any]:
    """Load a single FUNSD document image and its parsed JSON annotation."""
    images_dir = Path(images_dir)
    annotations_dir = Path(annotations_dir)

    # Handle sample ID with or without extension
    base_id = Path(sample_id).stem
    json_path = annotations_dir / f"{base_id}.json"
    img_path = images_dir / f"{base_id}.png"

    if not json_path.exists():
        raise FileNotFoundError(f"Annotation file not found: {json_path}")
    if not img_path.exists():
        # Fallback to .jpg / .jpeg if needed
        for ext in (".jpg", ".jpeg"):
            alt_img = images_dir / f"{base_id}{ext}"
            if alt_img.exists():
                img_path = alt_img
                break
        else:
            raise FileNotFoundError(f"Image file not found: {img_path}")

    with open(json_path, "r", encoding="utf-8") as f:
        annotation_data = json.load(f)

    # Open image (convert to RGB)
    with Image.open(img_path) as img:
        image = img.convert("RGB")
        width, height = image.size

    # Parse form items and extract words, boxes, labels, and linking relationships
    form_items = annotation_data.get("form", [])
    words_list: List[str] = []
    boxes_list: List[List[int]] = []
    labels_list: List[str] = []
    entities: List[Dict[str, Any]] = []
    linking_pairs: List[Tuple[int, int]] = []

    for item in form_items:
        item_id = item.get("id")
        item_label = item.get("label", "other").lower()
        item_box = item.get("box", [0, 0, 0, 0])
        item_text = item.get("text", "")
        item_words = item.get("words", [])
        item_links = item.get("linking", [])

        # Record QA linking pairs
        for link in item_links:
            if isinstance(link, (list, tuple)) and len(link) == 2:
                linking_pairs.append((link[0], link[1]))

        entity_entry = {
            "id": item_id,
            "text": item_text,
            "label": item_label,
            "box": item_box,
            "words": [],
        }

        # Iterate over individual words within the form element
        for w_idx, w in enumerate(item_words):
            word_text = w.get("text", "").strip()
            word_box = w.get("box", item_box)
            if not word_text:
                continue

            words_list.append(word_text)
            boxes_list.append(word_box)

            # Assign BIO tags: First word gets B-<LABEL>, subsequent get I-<LABEL>
            if item_label == "other":
                word_label = "O"
            else:
                prefix = "B-" if w_idx == 0 else "I-"
                word_label = f"{prefix}{item_label.upper()}"

            labels_list.append(word_label)
            entity_entry["words"].append({
                "text": word_text,
                "box": word_box,
                "bio_label": word_label,
            })

        entities.append(entity_entry)

    return {
        "id": base_id,
        "image_path": str(img_path),
        "annotation_path": str(json_path),
        "image": image,
        "width": width,
        "height": height,
        "words": words_list,
        "boxes": boxes_list,
        "labels": labels_list,
        "entities": entities,
        "linking": linking_pairs,
    }


def load_funsd_dataset(
    split: str = "training_data",
    root_dir: Optional[str | Path] = None,
    max_samples: Optional[int] = None,
) -> List[Dict[str, Any]]:
    """Load all document samples for a split into memory."""
    img_dir, ann_dir = get_split_paths(split=split, root_dir=root_dir)
    annotation_files = sorted(
        [f for f in ann_dir.iterdir() if f.suffix.lower() == ".json" and not f.name.startswith("._")]
    )

    if max_samples:
        annotation_files = annotation_files[:max_samples]

    samples: List[Dict[str, Any]] = []
    for ann_file in annotation_files:
        try:
            sample = load_funsd_sample(ann_file.stem, img_dir, ann_dir)
            samples.append(sample)
        except Exception as e:
            # Handle malformed files gracefully
            print(f"[Warning] Failed loading sample {ann_file.name}: {e}")

    return samples


def get_dataset_statistics(samples: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Compute aggregate statistical properties of a dataset split."""
    total_docs = len(samples)
    total_words = sum(len(s["words"]) for s in samples)
    words_per_doc = [len(s["words"]) for s in samples]

    label_counts: Dict[str, int] = {}
    entity_counts: Dict[str, int] = {}
    widths: List[int] = []
    heights: List[int] = []

    for s in samples:
        widths.append(s["width"])
        heights.append(s["height"])

        for lbl in s["labels"]:
            label_counts[lbl] = label_counts.get(lbl, 0) + 1

        for ent in s["entities"]:
            ent_lbl = ent["label"].upper()
            entity_counts[ent_lbl] = entity_counts.get(ent_lbl, 0) + 1

    avg_words = (total_words / total_docs) if total_docs > 0 else 0
    min_words = min(words_per_doc) if words_per_doc else 0
    max_words = max(words_per_doc) if words_per_doc else 0

    return {
        "num_documents": total_docs,
        "total_words": total_words,
        "avg_words_per_doc": round(avg_words, 2),
        "min_words_per_doc": min_words,
        "max_words_per_doc": max_words,
        "entity_counts": entity_counts,
        "bio_label_counts": label_counts,
        "resolutions": {
            "avg_width": round(sum(widths) / len(widths), 1) if widths else 0,
            "avg_height": round(sum(heights) / len(heights), 1) if heights else 0,
        },
    }
