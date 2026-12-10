"""
RETINOVA Model Evaluation
Evaluates the trained model on the test set.
"""

import os
import sys
import json
from pathlib import Path

import torch
import torch.nn as nn
from torch.utils.data import DataLoader
from torchvision import transforms, models

import pandas as pd
import numpy as np
from PIL import Image
from tqdm import tqdm
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import seaborn as sns
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score, f1_score,
    confusion_matrix, classification_report, cohen_kappa_score,
    roc_auc_score, roc_curve, auc
)

# Configuration
PROJECT_ROOT = Path(__file__).parent.parent
DATASET_DIR = PROJECT_ROOT / "dataset"
SPLITS_DIR = PROJECT_ROOT / "outputs" / "splits"
MODELS_DIR = PROJECT_ROOT / "models"
OUTPUTS_DIR = PROJECT_ROOT / "outputs"
EVAL_DIR = OUTPUTS_DIR / "evaluation"

CLASS_NAMES = {
    0: "No DR",
    1: "Mild NPDR",
    2: "Moderate NPDR",
    3: "Severe NPDR",
    4: "Proliferative DR"
}

class RetinaDataset:
    """Custom dataset for retina images."""

    def __init__(self, csv_file, img_dir, transform=None):
        self.data = pd.read_csv(csv_file)
        self.img_dir = Path(img_dir)
        self.transform = transform

    def __len__(self):
        return len(self.data)

    def __getitem__(self, idx):
        img_name = self.data.iloc[idx]['id_code']
        img_path = self.img_dir / f"{img_name}.png"

        image = Image.open(img_path).convert('RGB')
        label = int(self.data.iloc[idx]['diagnosis'])

        if self.transform:
            image = self.transform(image)

        return image, label

def load_model(checkpoint_path, device):
    """Load trained model from checkpoint."""
    checkpoint = torch.load(checkpoint_path, map_location=device, weights_only=False)

    # Build model architecture
    model = models.efficientnet_b0(weights=None)
    in_features = model.classifier[1].in_features
    model.classifier = nn.Sequential(
        nn.Dropout(p=0.3),
        nn.Linear(in_features, 5)
    )

    # Load weights
    model.load_state_dict(checkpoint['model_state_dict'])
    model = model.to(device)
    model.eval()

    return model, checkpoint

def evaluate_model(model, dataloader, device):
    """Evaluate model and collect predictions."""
    model.eval()

    all_preds = []
    all_labels = []
    all_probs = []
    all_logits = []

    with torch.no_grad():
        for images, labels in tqdm(dataloader, desc="Evaluating"):
            images = images.to(device)

            outputs = model(images)
            probs = torch.softmax(outputs, dim=1)
            _, predicted = torch.max(outputs, 1)

            all_preds.extend(predicted.cpu().numpy())
            all_labels.extend(labels.numpy())
            all_probs.extend(probs.cpu().numpy())
            all_logits.extend(outputs.detach().cpu().numpy())

    return np.array(all_labels), np.array(all_preds), np.array(all_probs), np.array(all_logits)

def plot_confusion_matrix(y_true, y_pred, save_path):
    """Plot and save confusion matrix."""
    cm = confusion_matrix(y_true, y_pred)

    plt.figure(figsize=(10, 8))
    sns.heatmap(
        cm, annot=True, fmt='d', cmap='Blues',
        xticklabels=[CLASS_NAMES[i] for i in range(5)],
        yticklabels=[CLASS_NAMES[i] for i in range(5)],
        cbar_kws={'label': 'Count'}
    )
    plt.xlabel('Predicted Label')
    plt.ylabel('True Label')
    plt.title('Confusion Matrix - RETINOVA Test Set')
    plt.tight_layout()
    plt.savefig(save_path, dpi=150, bbox_inches='tight')
    plt.close()

    print(f"Confusion matrix saved to {save_path}")

def plot_class_performance(y_true, y_pred, save_path):
    """Plot per-class performance metrics."""
    precision = precision_score(y_true, y_pred, average=None)
    recall = recall_score(y_true, y_pred, average=None)
    f1 = f1_score(y_true, y_pred, average=None)

    x = np.arange(5)
    width = 0.25

    fig, ax = plt.subplots(figsize=(12, 6))
    ax.bar(x - width, precision, width, label='Precision', alpha=0.8)
    ax.bar(x, recall, width, label='Recall', alpha=0.8)
    ax.bar(x + width, f1, width, label='F1-Score', alpha=0.8)

    ax.set_xlabel('Class')
    ax.set_ylabel('Score')
    ax.set_title('Per-Class Performance Metrics')
    ax.set_xticks(x)
    ax.set_xticklabels([CLASS_NAMES[i] for i in range(5)], rotation=45, ha='right')
    ax.legend()
    ax.grid(True, alpha=0.3, axis='y')
    ax.set_ylim(0, 1.1)

    plt.tight_layout()
    plt.savefig(save_path, dpi=150, bbox_inches='tight')
    plt.close()

    print(f"Class performance plot saved to {save_path}")

def plot_class_distribution_comparison(y_true, y_pred, save_path):
    """Compare true vs predicted class distributions."""
    fig, axes = plt.subplots(1, 2, figsize=(14, 5))

    # True distribution
    true_counts = pd.Series(y_true).value_counts().sort_index()
    axes[0].bar(range(5), [true_counts.get(i, 0) for i in range(5)], alpha=0.7, color='steelblue')
    axes[0].set_xlabel('Class')
    axes[0].set_ylabel('Count')
    axes[0].set_title('True Class Distribution')
    axes[0].set_xticks(range(5))
    axes[0].set_xticklabels([CLASS_NAMES[i] for i in range(5)], rotation=45, ha='right')
    axes[0].grid(True, alpha=0.3, axis='y')

    # Predicted distribution
    pred_counts = pd.Series(y_pred).value_counts().sort_index()
    axes[1].bar(range(5), [pred_counts.get(i, 0) for i in range(5)], alpha=0.7, color='coral')
    axes[1].set_xlabel('Class')
    axes[1].set_ylabel('Count')
    axes[1].set_title('Predicted Class Distribution')
    axes[1].set_xticks(range(5))
    axes[1].set_xticklabels([CLASS_NAMES[i] for i in range(5)], rotation=45, ha='right')
    axes[1].grid(True, alpha=0.3, axis='y')

    plt.tight_layout()
    plt.savefig(save_path, dpi=150, bbox_inches='tight')
    plt.close()

    print(f"Class distribution comparison saved to {save_path}")

def plot_roc_curves(y_true, y_probs, save_path):
    plt.figure(figsize=(10, 8))
    roc_values = {}
    for class_id in range(5):
        binary_true = (y_true == class_id).astype(int)
        if len(np.unique(binary_true)) < 2:
            continue
        fpr, tpr, _ = roc_curve(binary_true, y_probs[:, class_id])
        roc_auc = auc(fpr, tpr)
        roc_values[CLASS_NAMES[class_id]] = float(roc_auc)
        plt.plot(fpr, tpr, label=f"{CLASS_NAMES[class_id]} (AUC={roc_auc:.3f})")
    plt.plot([0, 1], [0, 1], "k--", linewidth=1)
    plt.xlabel("False Positive Rate")
    plt.ylabel("True Positive Rate")
    plt.title("One-vs-Rest ROC Curves")
    plt.legend(loc="lower right")
    plt.grid(True, alpha=0.3)
    plt.tight_layout()
    plt.savefig(save_path, dpi=150, bbox_inches="tight")
    plt.close()
    print(f"ROC curves saved to {save_path}")
    return roc_values

def bootstrap_metrics(y_true, y_pred, n_bootstrap=1000, seed=42):
    rng = np.random.default_rng(seed)
    accuracy_values = []
    macro_f1_values = []
    kappa_values = []
    indices = np.arange(len(y_true))
    for _ in range(n_bootstrap):
        sample = rng.choice(indices, size=len(indices), replace=True)
        if len(np.unique(y_true[sample])) < 2:
            continue
        accuracy_values.append(accuracy_score(y_true[sample], y_pred[sample]))
        macro_f1_values.append(f1_score(y_true[sample], y_pred[sample], average="macro", zero_division=0))
        kappa_values.append(cohen_kappa_score(y_true[sample], y_pred[sample], weights="quadratic"))
    def interval(values):
        return [float(np.percentile(values, 2.5)), float(np.percentile(values, 97.5))]
    return {
        "method": "1000 bootstrap resamples of the untouched test split",
        "seed": seed,
        "accuracy_95_ci": interval(accuracy_values),
        "macro_f1_95_ci": interval(macro_f1_values),
        "quadratic_kappa_95_ci": interval(kappa_values)
    }

def fit_temperature(logits, labels):
    temperature = torch.ones(1, requires_grad=True)
    optimizer = torch.optim.LBFGS([temperature], lr=0.1, max_iter=100)
    targets = torch.as_tensor(labels, dtype=torch.long)
    logits_tensor = torch.as_tensor(logits, dtype=torch.float32)
    def closure():
        optimizer.zero_grad()
        loss = torch.nn.functional.cross_entropy(logits_tensor / temperature.clamp(min=0.05), targets)
        loss.backward()
        return loss
    optimizer.step(closure)
    return float(temperature.detach().clamp(min=0.05).item())

def calibration_stats(y_true, probabilities, n_bins=15):
    confidences = probabilities.max(axis=1)
    predictions = probabilities.argmax(axis=1)
    correct = predictions == y_true
    bins = np.linspace(0.0, 1.0, n_bins + 1)
    bin_rows = []
    ece = 0.0
    for low, high in zip(bins[:-1], bins[1:]):
        mask = (confidences > low) & (confidences <= high)
        if not np.any(mask):
            continue
        accuracy = float(correct[mask].mean())
        confidence = float(confidences[mask].mean())
        fraction = float(mask.mean())
        ece += abs(accuracy - confidence) * fraction
        bin_rows.append({
            "lower": float(low),
            "upper": float(high),
            "count": int(mask.sum()),
            "accuracy": accuracy,
            "confidence": confidence
        })
    fig, ax = plt.subplots(figsize=(7, 6))
    ax.plot([0, 1], [0, 1], "k--", label="Perfect calibration")
    if bin_rows:
        ax.plot([row["confidence"] for row in bin_rows],
                [row["accuracy"] for row in bin_rows],
                marker="o", label="Model")
    ax.set_xlabel("Mean confidence")
    ax.set_ylabel("Observed accuracy")
    ax.set_title("Reliability Diagram")
    ax.legend()
    ax.grid(True, alpha=0.3)
    fig.tight_layout()
    fig.savefig(EVAL_DIR / "reliability_diagram.png", dpi=150, bbox_inches="tight")
    plt.close(fig)
    return {"ece": float(ece), "bins": bin_rows}

def main():
    """Run complete model evaluation."""
    print("=" * 70)
    print("RETINOVA MODEL EVALUATION")
    print("=" * 70)

    # Check for trained model
    checkpoint_path = MODELS_DIR / "best_model.pth"
    if not checkpoint_path.exists():
        print(f"\nERROR: No trained model found at {checkpoint_path}")
        print("Please run: python scripts/train_model.py first")
        return False

    # Setup device
    device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
    print(f"\nDevice: {device}")

    # Create evaluation directory
    EVAL_DIR.mkdir(parents=True, exist_ok=True)

    # Load model
    print("\nLoading trained model...")
    model, checkpoint = load_model(checkpoint_path, device)
    print(f"Model loaded from epoch {checkpoint['epoch']}")
    print(f"Validation loss: {checkpoint['val_loss']:.4f}")
    print(f"Validation accuracy: {checkpoint['val_acc']:.2f}%")

    # Load test dataset
    print("\nLoading test dataset...")
    test_csv = SPLITS_DIR / "test_split.csv"
    test_imgs_dir = DATASET_DIR / "train_images"

    test_transform = transforms.Compose([
        transforms.Resize((checkpoint['config']['image_size'], checkpoint['config']['image_size'])),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])
    ])

    test_dataset = RetinaDataset(test_csv, test_imgs_dir, test_transform)
    test_loader = DataLoader(
        test_dataset,
        batch_size=checkpoint['config']['batch_size'],
        shuffle=False,
        num_workers=0
    )

    print(f"Test dataset: {len(test_dataset)} samples")

    # Evaluate
    print("\n" + "=" * 70)
    print("RUNNING EVALUATION")
    print("=" * 70)

    y_true, y_pred, y_probs, y_logits = evaluate_model(model, test_loader, device)

    val_csv = SPLITS_DIR / "val_split.csv"
    val_dataset = RetinaDataset(val_csv, test_imgs_dir, test_transform)
    val_loader = DataLoader(val_dataset, batch_size=test_loader.batch_size, shuffle=False, num_workers=0)
    val_true, _, val_probs, val_logits = evaluate_model(model, val_loader, device)
    temperature = fit_temperature(val_logits, val_true)
    val_calibrated_logits = val_logits / temperature
    val_calibrated_probs = torch.softmax(torch.as_tensor(val_calibrated_logits), dim=1).numpy()
    calibration = calibration_stats(val_true, val_calibrated_probs)
    calibration["temperature"] = temperature
    calibration["method"] = "Temperature scaling fitted only on validation logits; ECE on validation data"
    checkpoint["temperature"] = temperature
    torch.save(checkpoint, MODELS_DIR / "best_model.pth")

    # Calculate metrics
    print("\n" + "=" * 70)
    print("EVALUATION RESULTS")
    print("=" * 70)

    accuracy = accuracy_score(y_true, y_pred)
    precision_macro = precision_score(y_true, y_pred, average='macro')
    recall_macro = recall_score(y_true, y_pred, average='macro')
    f1_macro = f1_score(y_true, y_pred, average='macro')
    f1_weighted = f1_score(y_true, y_pred, average='weighted')
    kappa = cohen_kappa_score(y_true, y_pred, weights='quadratic')
    try:
        macro_auc = roc_auc_score(
            np.eye(5)[y_true],
            y_probs,
            average="macro",
            multi_class="ovr"
        )
    except ValueError:
        macro_auc = None

    print(f"\nOverall Metrics:")
    print(f"  Accuracy:          {accuracy:.4f} ({accuracy*100:.2f}%)")
    print(f"  Macro Precision:   {precision_macro:.4f}")
    print(f"  Macro Recall:      {recall_macro:.4f}")
    print(f"  Macro F1-Score:    {f1_macro:.4f}")
    print(f"  Weighted F1-Score: {f1_weighted:.4f}")
    print(f"  Quadratic Kappa:   {kappa:.4f}")
    if macro_auc is not None:
        print(f"  Macro ROC-AUC:      {macro_auc:.4f}")

    # Per-class metrics
    print("\nPer-Class Metrics:")
    precision_per_class = precision_score(y_true, y_pred, average=None)
    recall_per_class = recall_score(y_true, y_pred, average=None)
    f1_per_class = f1_score(y_true, y_pred, average=None)

    for i in range(5):
        print(f"\n  Class {i} ({CLASS_NAMES[i]}):")
        print(f"    Precision: {precision_per_class[i]:.4f}")
        print(f"    Recall:    {recall_per_class[i]:.4f}")
        print(f"    F1-Score:  {f1_per_class[i]:.4f}")

    # Classification report
    print("\n" + "=" * 70)
    print("CLASSIFICATION REPORT")
    print("=" * 70)
    report = classification_report(
        y_true, y_pred,
        target_names=[CLASS_NAMES[i] for i in range(5)],
        digits=4
    )
    print("\n" + report)

    # Save metrics
    metrics = {
        "overall": {
            "accuracy": float(accuracy),
            "precision_macro": float(precision_macro),
            "recall_macro": float(recall_macro),
            "f1_macro": float(f1_macro),
            "f1_weighted": float(f1_weighted),
            "quadratic_kappa": float(kappa),
            "roc_auc_macro": None if macro_auc is None else float(macro_auc)
        },
        "per_class": {
            CLASS_NAMES[i]: {
                "precision": float(precision_per_class[i]),
                "recall": float(recall_per_class[i]),
                "f1_score": float(f1_per_class[i]),
                "support": int(np.sum(y_true == i))
            } for i in range(5)
        },
        "confusion_matrix": confusion_matrix(y_true, y_pred).tolist(),
        "test_samples": len(y_true),
        "support": {
            CLASS_NAMES[i]: int(np.sum(y_true == i)) for i in range(5)
        },
        "confidence_intervals": bootstrap_metrics(y_true, y_pred),
        "calibration": calibration
    }

    metrics_path = EVAL_DIR / "test_metrics.json"
    with open(metrics_path, 'w') as f:
        json.dump(metrics, f, indent=2)
    print(f"\nMetrics saved to {metrics_path}")

    # Save classification report
    report_path = EVAL_DIR / "classification_report.txt"
    with open(report_path, 'w') as f:
        f.write(report)
    print(f"Classification report saved to {report_path}")

    # Generate visualizations
    print("\n" + "=" * 70)
    print("GENERATING VISUALIZATIONS")
    print("=" * 70)

    plot_confusion_matrix(y_true, y_pred, EVAL_DIR / "confusion_matrix.png")
    plot_class_performance(y_true, y_pred, EVAL_DIR / "class_performance.png")
    plot_class_distribution_comparison(y_true, y_pred, EVAL_DIR / "class_distribution.png")
    per_class_auc = plot_roc_curves(y_true, y_probs, EVAL_DIR / "roc_curves.png")
    with open(EVAL_DIR / "test_metrics.json", "r") as handle:
        metrics_on_disk = json.load(handle)
    metrics_on_disk["per_class_auc"] = per_class_auc
    with open(EVAL_DIR / "test_metrics.json", "w") as handle:
        json.dump(metrics_on_disk, handle, indent=2)

    test_ids = test_dataset.data["id_code"].tolist()
    error_rows = []
    for image_id, true_id, pred_id, probs in zip(test_ids, y_true, y_pred, y_probs):
        if int(true_id) != int(pred_id):
            error_rows.append({
                "id_code": image_id,
                "true_class_id": int(true_id),
                "true_class": CLASS_NAMES[int(true_id)],
                "predicted_class_id": int(pred_id),
                "predicted_class": CLASS_NAMES[int(pred_id)],
                "predicted_confidence": float(probs[pred_id])
            })
    pd.DataFrame(error_rows).to_csv(EVAL_DIR / "misclassified_images.csv", index=False)

    print("\n" + "=" * 70)
    print("EVALUATION COMPLETE")
    print("=" * 70)
    print(f"\nAll evaluation results saved to: {EVAL_DIR}")
    print("\nNext steps:")
    print("  1. Review evaluation metrics and visualizations")
    print("  2. Start backend: python backend/app.py")
    print("  3. Test predictions with the frontend")

    return True

if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print(f"\nERROR during evaluation: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
