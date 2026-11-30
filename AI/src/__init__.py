"""PharmaLead AI - AI, NLP & Document Intelligence Subsystem.

Provides reusable components for document layout understanding,
information extraction, model training, evaluation, and inference.
"""

import os
# Optimize transformer load times by bypassing TensorFlow backend on Windows
os.environ.setdefault("USE_TF", "0")
os.environ.setdefault("TF_ENABLE_ONEDNN_OPTS", "0")

from .data_loader import (
    load_funsd_sample,
    load_funsd_dataset,
    get_dataset_statistics,
)
from .preprocessing import (
    normalize_bbox,
    unnormalize_bbox,
    prepare_model_inputs,
    FUNSDDataset,
)
from .model import (
    build_layoutlm_model,
    get_tokenizer,
)
from .train import (
    train_model,
    TrainingConfig,
)
from .evaluate import (
    compute_metrics,
    evaluate_model,
    plot_training_history,
    plot_confusion_matrix,
)
from .inference import (
    predict_document,
    format_predictions_as_json,
    visualize_predictions,
)

__all__ = [
    "load_funsd_sample",
    "load_funsd_dataset",
    "get_dataset_statistics",
    "normalize_bbox",
    "unnormalize_bbox",
    "prepare_model_inputs",
    "FUNSDDataset",
    "build_layoutlm_model",
    "get_tokenizer",
    "train_model",
    "TrainingConfig",
    "compute_metrics",
    "evaluate_model",
    "plot_training_history",
    "plot_confusion_matrix",
    "predict_document",
    "format_predictions_as_json",
    "visualize_predictions",
]
