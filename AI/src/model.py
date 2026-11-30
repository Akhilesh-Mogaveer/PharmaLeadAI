"""Model definition and initialization for LayoutLM Document Intelligence.

Wraps Hugging Face LayoutLMForTokenClassification with appropriate
label maps, spatial embedding configuration, and hardware device targeting.
"""

from __future__ import annotations
from typing import Dict, Any, Optional, Tuple
import torch
from transformers import (
    LayoutLMForTokenClassification,
    LayoutLMTokenizerFast,
    BertTokenizerFast,
    AutoTokenizer,
    AutoConfig,
)
from .preprocessing import DEFAULT_LABELS, LABEL2ID, ID2LABEL


DEFAULT_MODEL_NAME = "microsoft/layoutlm-base-uncased"


def get_tokenizer(model_name: str = DEFAULT_MODEL_NAME) -> Any:
    """Load the fast tokenizer matching the LayoutLM architecture."""
    try:
        tokenizer = LayoutLMTokenizerFast.from_pretrained(model_name)
    except Exception:
        # Fallback to general fast tokenizer or BERT tokenizer
        try:
            tokenizer = AutoTokenizer.from_pretrained(model_name)
        except Exception:
            tokenizer = BertTokenizerFast.from_pretrained("bert-base-uncased")
    return tokenizer


def build_layoutlm_model(
    model_name: str = DEFAULT_MODEL_NAME,
    num_labels: int = len(DEFAULT_LABELS),
    label2id: Optional[Dict[str, int]] = None,
    id2label: Optional[Dict[int, str]] = None,
    device: Optional[str | torch.device] = None,
) -> Tuple[LayoutLMForTokenClassification, torch.device]:
    """Construct and configure LayoutLMForTokenClassification for document token classification.
    
    Detects and applies GPU acceleration if available, otherwise defaults to CPU.
    """
    if label2id is None:
        label2id = LABEL2ID
    if id2label is None:
        id2label = ID2LABEL

    # Hardware target selection
    if device is None:
        selected_device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    else:
        selected_device = torch.device(device)

    # Load configuration
    try:
        config = AutoConfig.from_pretrained(
            model_name,
            num_labels=num_labels,
            label2id=label2id,
            id2label=id2label,
        )
        model = LayoutLMForTokenClassification.from_pretrained(
            model_name,
            config=config,
        )
    except Exception as e:
        print(f"[Warning] Loading {model_name} from pretrained failed ({e}), constructing from config.")
        config = AutoConfig.from_pretrained(
            "bert-base-uncased",
            num_labels=num_labels,
            label2id=label2id,
            id2label=id2label,
        )
        model = LayoutLMForTokenClassification(config=config)

    model.to(selected_device)
    return model, selected_device
