"""Training pipeline for fine-tuning LayoutLM on the FUNSD dataset.

Provides both Hugging Face Trainer integration and a native PyTorch training loop
with reproducible seeds, checkpointing, and validation loss tracking.
"""

from __future__ import annotations
import os
import random
from dataclasses import dataclass, field
from typing import Dict, Any, Optional, List
import numpy as np
import torch
from torch.utils.data import DataLoader
from transformers import (
    Trainer,
    TrainingArguments,
    default_data_collator,
)
from .evaluate import compute_metrics


def set_seed(seed: int = 42) -> None:
    """Set random seed for reproducibility across Python, NumPy, and PyTorch."""
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)


@dataclass
class TrainingConfig:
    """Hyperparameters and configuration for document model fine-tuning."""
    output_dir: str = "AI/outputs/models/layoutlm-funsd"
    num_epochs: int = 3
    batch_size: int = 2
    eval_batch_size: int = 2
    learning_rate: float = 5.0e-5
    warmup_ratio: float = 0.1
    weight_decay: float = 0.01
    logging_steps: int = 10
    eval_steps: int = 50
    save_steps: int = 50
    seed: int = 42
    gradient_accumulation_steps: int = 2
    fp16: bool = False
    device: Optional[str] = None


def train_with_hf_trainer(
    model: Any,
    train_dataset: Any,
    eval_dataset: Any,
    tokenizer: Any,
    config: TrainingConfig,
) -> Tuple[Any, Dict[str, Any]]:
    """Fine-tune LayoutLM using Hugging Face Trainer."""
    set_seed(config.seed)

    os.makedirs(config.output_dir, exist_ok=True)

    use_fp16 = config.fp16 and torch.cuda.is_available()

    training_args = TrainingArguments(
        output_dir=config.output_dir,
        num_train_epochs=config.num_epochs,
        per_device_train_batch_size=config.batch_size,
        per_device_eval_batch_size=config.eval_batch_size,
        learning_rate=config.learning_rate,
        weight_decay=config.weight_decay,
        warmup_ratio=config.warmup_ratio,
        logging_steps=config.logging_steps,
        evaluation_strategy="steps",
        eval_steps=config.eval_steps,
        save_steps=config.save_steps,
        save_total_limit=2,
        seed=config.seed,
        fp16=use_fp16,
        gradient_accumulation_steps=config.gradient_accumulation_steps,
        load_best_model_at_end=True,
        metric_for_best_model="f1",
        report_to="none",
    )

    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=train_dataset,
        eval_dataset=eval_dataset,
        tokenizer=tokenizer,
        data_collator=default_data_collator,
        compute_metrics=compute_metrics,
    )

    train_result = trainer.train()
    trainer.save_model(config.output_dir)

    history = {
        "train_loss": [log["loss"] for log in trainer.state.log_history if "loss" in log],
        "eval_loss": [log["eval_loss"] for log in trainer.state.log_history if "eval_loss" in log],
        "eval_f1": [log["eval_f1"] for log in trainer.state.log_history if "eval_f1" in log],
    }

    return trainer.model, history


def train_native_pytorch(
    model: Any,
    train_dataset: Any,
    eval_dataset: Any,
    config: TrainingConfig,
) -> Tuple[Any, Dict[str, Any]]:
    """Native PyTorch training loop fallback with AdamW optimizer."""
    set_seed(config.seed)
    device = torch.device(config.device or ("cuda" if torch.cuda.is_available() else "cpu"))
    model.to(device)

    train_loader = DataLoader(
        train_dataset,
        batch_size=config.batch_size,
        shuffle=True,
    )
    eval_loader = DataLoader(
        eval_dataset,
        batch_size=config.eval_batch_size,
        shuffle=False,
    )

    optimizer = torch.optim.AdamW(
        model.parameters(),
        lr=config.learning_rate,
        weight_decay=config.weight_decay,
    )

    history: Dict[str, List[float]] = {"train_loss": [], "eval_loss": []}

    print(f"[Training] Starting native PyTorch training for {config.num_epochs} epochs on {device}...")

    for epoch in range(1, config.num_epochs + 1):
        model.train()
        epoch_loss = 0.0
        step_count = 0

        for step, batch in enumerate(train_loader):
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

            loss = outputs.loss / config.gradient_accumulation_steps
            loss.backward()

            epoch_loss += outputs.loss.item()
            step_count += 1

            if (step + 1) % config.gradient_accumulation_steps == 0:
                torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=1.0)
                optimizer.step()
                optimizer.zero_grad()

        avg_train_loss = epoch_loss / max(step_count, 1)
        history["train_loss"].append(avg_train_loss)

        # Validation phase
        model.eval()
        eval_loss = 0.0
        eval_steps = 0
        with torch.no_grad():
            for batch in eval_loader:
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
                eval_loss += outputs.loss.item() if outputs.loss is not None else 0.0
                eval_steps += 1

        avg_eval_loss = eval_loss / max(eval_steps, 1)
        history["eval_loss"].append(avg_eval_loss)

        print(f"Epoch {epoch}/{config.num_epochs} - Train Loss: {avg_train_loss:.4f} - Eval Loss: {avg_eval_loss:.4f}")

    os.makedirs(config.output_dir, exist_ok=True)
    torch.save(model.state_dict(), os.path.join(config.output_dir, "pytorch_model.bin"))

    return model, history


def train_model(
    model: Any,
    train_dataset: Any,
    eval_dataset: Any,
    tokenizer: Any,
    config: Optional[TrainingConfig] = None,
    use_trainer: bool = True,
) -> Tuple[Any, Dict[str, Any]]:
    """Unified entry point for fine-tuning LayoutLM."""
    if config is None:
        config = TrainingConfig()

    if use_trainer:
        try:
            return train_with_hf_trainer(model, train_dataset, eval_dataset, tokenizer, config)
        except Exception as e:
            print(f"[Warning] HF Trainer training encountered an issue ({e}). Falling back to native PyTorch loop.")

    return train_native_pytorch(model, train_dataset, eval_dataset, config)
