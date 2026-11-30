"""Evaluation metrics, seqeval entity-level calculation, and visualization utilities.

Improves on raw token-level accuracy by assessing strict BIO entity boundaries
(headers, questions, answers) and rendering diagnostic plots.
"""

from __future__ import annotations
from typing import List, Dict, Any, Tuple, Optional
import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns
from sklearn.metrics import confusion_matrix
from .preprocessing import ID2LABEL, DEFAULT_LABELS

# Attempt importing seqeval metrics
try:
    from seqeval.metrics import (
        classification_report,
        f1_score,
        precision_score,
        recall_score,
    )
    SEQEVAL_AVAILABLE = True
except ImportError:
    SEQEVAL_AVAILABLE = False


def compute_metrics(
    eval_predictions: Any,
    id2label: Optional[Dict[int, str]] = None,
) -> Dict[str, float]:
    """Compute entity-level Precision, Recall, and F1-score for Trainer evaluation.
    
    Filters out padding and ignored index (-100) positions before computing seqeval metrics.
    """
    if id2label is None:
        id2label = ID2LABEL

    predictions, labels = eval_predictions
    preds = np.argmax(predictions, axis=2)

    # Convert numeric IDs to string labels, filtering out -100
    true_predictions: List[List[str]] = []
    true_labels: List[List[str]] = []

    for pred_seq, label_seq in zip(preds, labels):
        cur_preds: List[str] = []
        cur_labels: List[str] = []
        for p, l in zip(pred_seq, label_seq):
            if l != -100:
                cur_preds.append(id2label.get(int(p), "O"))
                cur_labels.append(id2label.get(int(l), "O"))
        true_predictions.append(cur_preds)
        true_labels.append(cur_labels)

    if SEQEVAL_AVAILABLE:
        precision = float(precision_score(true_labels, true_predictions, zero_division=0))
        recall = float(recall_score(true_labels, true_predictions, zero_division=0))
        f1 = float(f1_score(true_labels, true_predictions, zero_division=0))
    else:
        # Fallback token-level flat calculation if seqeval is unavailable
        flat_true = [item for sublist in true_labels for item in sublist]
        flat_pred = [item for sublist in true_predictions for item in sublist]
        correct = sum(t == p for t, p in zip(flat_true, flat_pred))
        total = len(flat_true) if flat_true else 1
        acc = correct / total
        precision, recall, f1 = acc, acc, acc

    return {
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "f1": round(f1, 4),
    }


def evaluate_model(
    model: Any,
    eval_dataloader: Any,
    device: Any,
    id2label: Optional[Dict[int, str]] = None,
) -> Dict[str, Any]:
    """Run evaluation loop over a DataLoader and return metrics."""
    import torch

    model.eval()
    all_preds: List[np.ndarray] = []
    all_labels: List[np.ndarray] = []
    total_loss = 0.0
    steps = 0

    with torch.no_grad():
        for batch in eval_dataloader:
            input_ids = batch["input_ids"].to(device)
            bbox = batch["bbox"].to(device)
            attention_mask = batch["attention_mask"].to(device)
            token_type_ids = batch["token_type_ids"].to(device)
            labels = batch["labels"].to(device)

            outputs = model(
                input_ids=input_ids,
                bbox=bbox,
                attention_mask=attention_mask,
                token_type_ids=token_type_ids,
                labels=labels,
            )

            total_loss += outputs.loss.item() if outputs.loss is not None else 0.0
            steps += 1

            logits = outputs.logits.detach().cpu().numpy()
            label_ids = labels.detach().cpu().numpy()

            all_preds.append(logits)
            all_labels.append(label_ids)

    if not all_preds:
        return {"loss": 0.0, "precision": 0.0, "recall": 0.0, "f1": 0.0}

    stacked_preds = np.concatenate(all_preds, axis=0)
    stacked_labels = np.concatenate(all_labels, axis=0)

    metrics = compute_metrics((stacked_preds, stacked_labels), id2label=id2label)
    metrics["loss"] = round(total_loss / max(steps, 1), 4)
    return metrics


def plot_training_history(
    history: Dict[str, List[float]],
    save_path: Optional[str] = None,
) -> plt.Figure:
    """Plot training and validation loss curves across epochs/steps."""
    fig, ax = plt.subplots(figsize=(8, 4.5))
    epochs = range(1, len(history.get("train_loss", [])) + 1)

    if "train_loss" in history:
        ax.plot(epochs, history["train_loss"], "o-", label="Training Loss", color="#1E3A8A")
    if "eval_loss" in history:
        ax.plot(epochs, history["eval_loss"], "s--", label="Validation Loss", color="#10B981")

    ax.set_title("LayoutLM Fine-Tuning Loss History", fontsize=13, fontweight="bold")
    ax.set_xlabel("Epoch / Eval Interval", fontsize=11)
    ax.set_ylabel("Loss", fontsize=11)
    ax.grid(True, linestyle="--", alpha=0.6)
    ax.legend(frameon=True)
    plt.tight_layout()

    if save_path:
        fig.savefig(save_path, dpi=300, bbox_inches="tight")

    return fig


def plot_confusion_matrix(
    y_true: List[str],
    y_pred: List[str],
    labels: Optional[List[str]] = None,
    save_path: Optional[str] = None,
) -> plt.Figure:
    """Plot normalized confusion matrix for token / entity predictions."""
    if labels is None:
        labels = DEFAULT_LABELS

    cm = confusion_matrix(y_true, y_pred, labels=labels, normalize="true")
    fig, ax = plt.subplots(figsize=(8, 6.5))
    sns.heatmap(
        cm,
        annot=True,
        fmt=".2f",
        cmap="Blues",
        xticklabels=labels,
        yticklabels=labels,
        ax=ax,
    )
    ax.set_title("Token Classification Confusion Matrix", fontsize=13, fontweight="bold")
    ax.set_xlabel("Predicted Label", fontsize=11)
    ax.set_ylabel("True Ground Truth", fontsize=11)
    plt.xticks(rotation=45, ha="right")
    plt.yticks(rotation=0)
    plt.tight_layout()

    if save_path:
        fig.savefig(save_path, dpi=300, bbox_inches="tight")

    return fig
