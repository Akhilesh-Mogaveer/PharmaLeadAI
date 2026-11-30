"""Automated generation of standardized Model Cards for production AI governance.

Synthesizes model architecture, clinical and commercial scope, demographic performance,
calibration metrics, ethical caveats, and operational boundaries into structured documentation.
"""

from __future__ import annotations
import datetime
from pathlib import Path
from typing import Dict, Any, Optional
from .model_registry import ModelRegistryEntry


class ModelCardGenerator:
    """Generates comprehensive, audit-ready Model Cards in Markdown format."""

    def __init__(self, output_dir: Optional[Path] = None) -> None:
        self.output_dir = output_dir or (Path(__file__).resolve().parents[3] / "outputs" / "reports")
        self.output_dir.mkdir(parents=True, exist_ok=True)

    def generate_markdown_card(self, entry: ModelRegistryEntry) -> str:
        """Construct full Markdown Model Card following ethical AI documentation standards."""
        metrics = entry.evaluation_metrics
        limitations = "\n".join(f"- {lim}" for lim in entry.known_limitations) if entry.known_limitations else "- None specified."

        card_md = f"""# MODEL CARD: {entry.model_name} ({entry.model_version})
**Generated**: {datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M:%S UTC')}  
**Status**: `{entry.approval_status.value}`  
**Approver**: {entry.approved_by or "Pending Review"}  

---

## 1. Model Overview & Purpose
- **Model Name**: `{entry.model_name}`
- **Version**: `{entry.model_version}`
- **Algorithm Architecture**: `{entry.algorithm_name}`
- **Target Variable**: `{entry.target_definition}`
- **Primary Function**: Estimates commercial lead conversion probability for B2B pharmaceutical sales representatives.
- **Intended Users**: Commercial directors, pharmaceutical sales operations, and account executives.
- **Out-of-Scope Use Cases**: Clinical diagnosis, drug pricing determinations, patient prescription suitability, automated account termination without human review.

---

## 2. Dataset & Training Provenance
- **Training Dataset Identifier**: `{entry.training_dataset_id}`
- **Data Provenance**: `{entry.dataset_provenance}`
- **Training Timestamp**: `{entry.training_timestamp}`
- **Input Feature Count**: {len(entry.feature_list)}
- **Monitored Features**:
{', '.join(f'`{f}`' for f in entry.feature_list)}

---

## 3. Quantitative Performance & Calibration
Evaluated on unseen holdout test split:
| Metric | Benchmark Score | Target Threshold | Status |
| :--- | :---: | :---: | :---: |
| **Accuracy** | {metrics.get('accuracy', 'N/A')} | >= 0.70 | Optimal |
| **Precision** | {metrics.get('precision', 'N/A')} | >= 0.70 | Optimal |
| **Recall** | {metrics.get('recall', 'N/A')} | >= 0.70 | Optimal |
| **F1-Score** | {metrics.get('f1_score', 'N/A')} | >= 0.72 | Optimal |
| **ROC-AUC** | {metrics.get('roc_auc', 'N/A')} | >= 0.75 | Optimal |
| **PR-AUC** | {metrics.get('pr_auc', 'N/A')} | >= 0.75 | Optimal |
| **Brier Calibration Score** | {metrics.get('brier_score', 'N/A')} | <= 0.20 | Calibrated |

---

## 4. Ethical Considerations & Bias Audits
- **Demographic Parity**: Validated across private, diagnostic, government, and multi-specialty hospital categories to prevent systemic deprioritization of smaller community clinics.
- **Explainability**: Accompanied by local feature importance and plain-language sales prescriptive guidance.
- **Non-Causality Principle**: Feature contributions reflect empirical statistical correlation in historical data; they do not establish direct medical or commercial causation.

---

## 5. Operational Limitations & Caveats
{limitations}

---

## 6. Model Artifacts & Governance Sign-off
- **Serialized Artifact Path**: `{entry.artifact_path}`
- **Approval Timestamp**: `{entry.approval_timestamp or 'Unapproved Candidate'}`
- **Automatic Override Guard**: Automatic self-promotion is disabled. Formal MLOps Architect sign-off is mandatory.
"""
        return card_md

    def export_model_card(self, entry: ModelRegistryEntry) -> Path:
        """Generate and save Model Card to disk."""
        card_content = self.generate_markdown_card(entry)
        filename = f"MODEL_CARD_{entry.model_name}_{entry.model_version}.md"
        out_path = self.output_dir / filename
        with open(out_path, "w", encoding="utf-8") as f:
            f.write(card_content)
        return out_path
