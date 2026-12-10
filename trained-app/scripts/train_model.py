"""
RETINOVA Model Training Pipeline
Trains EfficientNet-B0 for diabetic retinopathy classification.
"""

import os
import sys
import json
import time
import argparse
import random
from pathlib import Path
from datetime import datetime

import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import Dataset, DataLoader, WeightedRandomSampler
from torchvision import transforms, models
from torch.amp import autocast, GradScaler

import pandas as pd
import numpy as np
from PIL import Image
from tqdm import tqdm
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from sklearn.metrics import precision_score, recall_score, f1_score, cohen_kappa_score

# Configuration
PROJECT_ROOT = Path(__file__).parent.parent
DATASET_DIR = PROJECT_ROOT / "dataset"
SPLITS_DIR = PROJECT_ROOT / "outputs" / "splits"
MODELS_DIR = PROJECT_ROOT / "models"
OUTPUTS_DIR = PROJECT_ROOT / "outputs"

# Training hyperparameters
CONFIG = {
    "model_name": "efficientnet_b0",
    "image_size": 256,
    "batch_size": 8,
    "num_epochs": 30,
    "learning_rate": 1e-4,
    "weight_decay": 1e-5,
    "num_classes": 5,
    "num_workers": 0,  # Set to 0 for Windows compatibility
    "seed": 42,
    "early_stopping_patience": 7,
    "lr_scheduler_patience": 3,
    "lr_scheduler_factor": 0.5,
    "head_epochs": 5,
    "imbalance_mode": "weighted_sampler",
    "loss": "cross_entropy",
}

CLASS_NAMES = {
    0: "No DR",
    1: "Mild NPDR",
    2: "Moderate NPDR",
    3: "Severe NPDR",
    4: "Proliferative DR"
}

# Set random seeds for reproducibility
def set_seed(seed):
    torch.manual_seed(seed)
    torch.cuda.manual_seed_all(seed)
    np.random.seed(seed)
    random.seed(seed)
    torch.backends.cudnn.deterministic = True
    torch.backends.cudnn.benchmark = False

set_seed(CONFIG["seed"])

class RetinaDataset(Dataset):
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

def get_transforms():
    """Get training and validation transforms."""

    # Training augmentations
    train_transform = transforms.Compose([
        transforms.Resize((CONFIG["image_size"], CONFIG["image_size"])),
        transforms.RandomHorizontalFlip(p=0.5),
        transforms.RandomVerticalFlip(p=0.5),
        transforms.RandomRotation(degrees=15),
        transforms.ColorJitter(brightness=0.2, contrast=0.2, saturation=0.1),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])
    ])

    # Validation/Test transforms (no augmentation)
    val_transform = transforms.Compose([
        transforms.Resize((CONFIG["image_size"], CONFIG["image_size"])),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])
    ])

    return train_transform, val_transform

def get_class_weights(csv_file):
    """Calculate class weights for imbalanced dataset."""
    df = pd.read_csv(csv_file)
    class_counts = df['diagnosis'].value_counts().sort_index().values
    total = len(df)
    weights = total / (len(class_counts) * class_counts)
    return torch.FloatTensor(weights)

def create_weighted_sampler(csv_file):
    """Create weighted sampler for handling class imbalance."""
    df = pd.read_csv(csv_file)
    class_counts = df['diagnosis'].value_counts().sort_index().values

    # Calculate sample weights
    class_weights = 1. / class_counts
    sample_weights = [class_weights[label] for label in df['diagnosis']]

    sampler = WeightedRandomSampler(
        weights=sample_weights,
        num_samples=len(sample_weights),
        replacement=True
    )

    return sampler

def build_model(num_classes=5, pretrained=True):
    """Build EfficientNet-B0 model."""
    if pretrained:
        try:
            model = models.efficientnet_b0(weights=models.EfficientNet_B0_Weights.DEFAULT)
        except Exception as exc:
            print(f"WARNING: pretrained weights unavailable ({exc}); using random initialization")
            model = models.efficientnet_b0(weights=None)
    else:
        model = models.efficientnet_b0(weights=None)

    # Replace the classifier
    in_features = model.classifier[1].in_features
    model.classifier = nn.Sequential(
        nn.Dropout(p=0.3),
        nn.Linear(in_features, num_classes)
    )

    return model

def train_epoch(model, dataloader, criterion, optimizer, device, scaler):
    """Train for one epoch."""
    model.train()
    running_loss = 0.0
    correct = 0
    total = 0

    pbar = tqdm(dataloader, desc="Training")
    for images, labels in pbar:
        images, labels = images.to(device), labels.to(device)

        optimizer.zero_grad()

        # Mixed precision training
        with autocast("cuda", enabled=device.type == "cuda"):
            outputs = model(images)
            loss = criterion(outputs, labels)

        scaler.scale(loss).backward()
        scaler.step(optimizer)
        scaler.update()

        # Statistics
        running_loss += loss.item() * images.size(0)
        _, predicted = torch.max(outputs, 1)
        total += labels.size(0)
        correct += (predicted == labels).sum().item()

        pbar.set_postfix({'loss': loss.item(), 'acc': 100 * correct / total})

    epoch_loss = running_loss / total
    epoch_acc = 100 * correct / total

    return epoch_loss, epoch_acc

def validate_epoch(model, dataloader, criterion, device):
    """Validate for one epoch."""
    model.eval()
    running_loss = 0.0
    correct = 0
    total = 0
    all_preds = []
    all_labels = []

    with torch.no_grad():
        pbar = tqdm(dataloader, desc="Validation")
        for images, labels in pbar:
            images, labels = images.to(device), labels.to(device)

            outputs = model(images)
            loss = criterion(outputs, labels)

            running_loss += loss.item() * images.size(0)
            _, predicted = torch.max(outputs, 1)
            total += labels.size(0)
            correct += (predicted == labels).sum().item()
            all_preds.extend(predicted.detach().cpu().numpy())
            all_labels.extend(labels.detach().cpu().numpy())

            pbar.set_postfix({'loss': loss.item(), 'acc': 100 * correct / total})

    epoch_loss = running_loss / total
    epoch_acc = 100 * correct / total

    macro_f1 = float(f1_score(all_labels, all_preds, average="macro", zero_division=0))
    macro_recall = float(recall_score(all_labels, all_preds, average="macro", zero_division=0))
    kappa = float(cohen_kappa_score(all_labels, all_preds, weights="quadratic"))
    return epoch_loss, epoch_acc, macro_f1, macro_recall, kappa

def plot_training_history(history, save_path):
    """Plot and save training history."""
    fig, axes = plt.subplots(1, 2, figsize=(14, 5))

    # Loss plot
    axes[0].plot(history['train_loss'], label='Train Loss', marker='o')
    axes[0].plot(history['val_loss'], label='Val Loss', marker='s')
    axes[0].set_xlabel('Epoch')
    axes[0].set_ylabel('Loss')
    axes[0].set_title('Training and Validation Loss')
    axes[0].legend()
    axes[0].grid(True, alpha=0.3)

    # Accuracy plot
    axes[1].plot(history['train_acc'], label='Train Acc', marker='o')
    axes[1].plot(history['val_acc'], label='Val Acc', marker='s')
    axes[1].set_xlabel('Epoch')
    axes[1].set_ylabel('Accuracy (%)')
    axes[1].set_title('Training and Validation Accuracy')
    axes[1].legend()
    axes[1].grid(True, alpha=0.3)

    if "val_macro_f1" in history:
        fig2, ax2 = plt.subplots(figsize=(7, 5))
        ax2.plot(history["val_macro_f1"], label="Validation Macro F1", marker="o")
        ax2.plot(history["val_quadratic_kappa"], label="Validation Quadratic Kappa", marker="s")
        ax2.set_xlabel("Epoch")
        ax2.set_ylabel("Score")
        ax2.set_title("Validation Clinical Metrics")
        ax2.legend()
        ax2.grid(True, alpha=0.3)
        fig2.tight_layout()
        fig2.savefig(save_path.with_name("validation_clinical_metrics.png"), dpi=150, bbox_inches="tight")
        plt.close(fig2)

    plt.tight_layout()
    plt.savefig(save_path, dpi=150, bbox_inches='tight')
    plt.close()

    print(f"Training history plot saved to {save_path}")

def train_model(resume_path=None, batch_size=None, num_epochs=None):
    """Complete training pipeline."""
    print("=" * 70)
    if batch_size is not None:
        CONFIG["batch_size"] = batch_size
    if num_epochs is not None:
        CONFIG["num_epochs"] = num_epochs
    print("RETINOVA MODEL TRAINING")
    print("=" * 70)

    # Check CUDA
    device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
    print(f"\nDevice: {device}")

    if torch.cuda.is_available():
        print(f"GPU: {torch.cuda.get_device_name(0)}")
        print(f"GPU Memory: {torch.cuda.get_device_properties(0).total_memory / 1e9:.2f} GB")
    else:
        print("WARNING: CUDA not available, training on CPU (will be slow)")

    # Create directories
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    OUTPUTS_DIR.mkdir(parents=True, exist_ok=True)

    # Print configuration
    print("\nTraining Configuration:")
    for key, value in CONFIG.items():
        print(f"  {key}: {value}")

    # Load datasets
    print("\nLoading datasets...")
    train_transform, val_transform = get_transforms()

    train_csv = SPLITS_DIR / "train_split.csv"
    val_csv = SPLITS_DIR / "val_split.csv"
    train_imgs_dir = DATASET_DIR / "train_images"

    train_dataset = RetinaDataset(train_csv, train_imgs_dir, train_transform)
    val_dataset = RetinaDataset(val_csv, train_imgs_dir, val_transform)

    print(f"Train dataset: {len(train_dataset)} samples")
    print(f"Val dataset: {len(val_dataset)} samples")

    # Create weighted sampler for training
    train_sampler = create_weighted_sampler(train_csv)

    train_loader = DataLoader(
        train_dataset,
        batch_size=CONFIG["batch_size"],
        sampler=train_sampler,
        num_workers=CONFIG["num_workers"],
        pin_memory=True if torch.cuda.is_available() else False
    )

    val_loader = DataLoader(
        val_dataset,
        batch_size=CONFIG["batch_size"],
        shuffle=False,
        num_workers=CONFIG["num_workers"],
        pin_memory=True if torch.cuda.is_available() else False
    )

    # Build model
    print("\nBuilding model...")
    model = build_model(num_classes=CONFIG["num_classes"])
    model = model.to(device)
    for parameter in model.features.parameters():
        parameter.requires_grad = False
    print("Stage 1: backbone frozen; training classification head")
    start_epoch = 0
    if resume_path:
        resume_path = Path(resume_path)
        if not resume_path.exists():
            raise FileNotFoundError(f"Resume checkpoint not found: {resume_path}")
        checkpoint = torch.load(resume_path, map_location=device, weights_only=False)
        model.load_state_dict(checkpoint["model_state_dict"])
        start_epoch = int(checkpoint.get("epoch", 0))
        best_epoch = start_epoch
        print(f"Resuming from checkpoint epoch {start_epoch}")
        if start_epoch >= CONFIG["num_epochs"]:
            print(
                f"Checkpoint already reached the configured {CONFIG['num_epochs']}-epoch limit; "
                "no training or metadata files were changed."
            )
            return model, {}
        if start_epoch >= CONFIG["head_epochs"]:
            for stage_index, block in enumerate(model.features):
                if stage_index >= len(model.features) - 2:
                    for parameter in block.parameters():
                        parameter.requires_grad = True

    # Use one primary imbalance strategy: inverse-frequency weighted sampling.
    print("Imbalance strategy: inverse-frequency WeightedRandomSampler")
    criterion = nn.CrossEntropyLoss()
    optimizer = optim.AdamW(
        filter(lambda parameter: parameter.requires_grad, model.parameters()),
        lr=CONFIG["learning_rate"],
        weight_decay=CONFIG["weight_decay"]
    )
    if resume_path:
        if "optimizer_state_dict" in checkpoint:
            optimizer.load_state_dict(checkpoint["optimizer_state_dict"])

    # Learning rate scheduler
    scheduler = optim.lr_scheduler.ReduceLROnPlateau(
        optimizer,
        mode='min',
        factor=CONFIG["lr_scheduler_factor"],
        patience=CONFIG["lr_scheduler_patience"]
    )

    # Mixed precision scaler
    scaler = GradScaler("cuda", enabled=torch.cuda.is_available())

    # Training history
    history = {
        'train_loss': [],
        'train_acc': [],
        'val_loss': [],
        'val_acc': [],
        'val_macro_f1': [],
        'val_macro_recall': [],
        'val_quadratic_kappa': []
    }
    history_path = OUTPUTS_DIR / "training_history.json"
    best_val_loss = float('inf')
    best_val_macro_f1 = -1.0
    best_val_kappa = -1.0
    patience_counter = 0
    best_epoch = 0
    best_checkpoint_path = MODELS_DIR / "best_model.pth"
    if resume_path and best_checkpoint_path.exists():
        best_checkpoint = torch.load(
            best_checkpoint_path, map_location="cpu", weights_only=False
        )
        best_epoch = int(best_checkpoint.get("epoch", 0))
        best_val_macro_f1 = float(best_checkpoint.get("val_macro_f1", -1.0))
        best_val_kappa = float(best_checkpoint.get("val_quadratic_kappa", -1.0))
        best_val_loss = float(best_checkpoint.get("val_loss", float("inf")))
        patience_counter = max(0, start_epoch - best_epoch)
    if resume_path and history_path.exists():
        with open(history_path, "r") as handle:
            history = json.load(handle)
        if history.get("val_macro_f1"):
            best_epoch_index = max(
                range(len(history["val_macro_f1"])),
                key=lambda index: (
                    history["val_macro_f1"][index],
                    history["val_quadratic_kappa"][index]
                )
            )
            best_epoch = best_epoch_index + 1
            best_val_macro_f1 = history["val_macro_f1"][best_epoch_index]
            best_val_kappa = history["val_quadratic_kappa"][best_epoch_index]
            best_val_loss = history["val_loss"][best_epoch_index]
            patience_counter = max(0, start_epoch - best_epoch)

    # Training loop
    print("\n" + "=" * 70)
    print("STARTING TRAINING")
    print("=" * 70)

    start_time = time.time()

    for epoch in range(start_epoch, CONFIG["num_epochs"]):
        print(f"\nEpoch [{epoch+1}/{CONFIG['num_epochs']}]")

        # Train
        train_loss, train_acc = train_epoch(
            model, train_loader, criterion, optimizer, device, scaler
        )

        # Validate
        val_loss, val_acc, val_macro_f1, val_macro_recall, val_kappa = validate_epoch(
            model, val_loader, criterion, device
        )

        # Update history
        history['train_loss'].append(train_loss)
        history['train_acc'].append(train_acc)
        history['val_loss'].append(val_loss)
        history['val_acc'].append(val_acc)
        history['val_macro_f1'].append(val_macro_f1)
        history['val_macro_recall'].append(val_macro_recall)
        history['val_quadratic_kappa'].append(val_kappa)

        # Print epoch summary
        print(f"\nEpoch {epoch+1} Summary:")
        print(f"  Train Loss: {train_loss:.4f} | Train Acc: {train_acc:.2f}%")
        print(f"  Val Loss:   {val_loss:.4f} | Val Acc:   {val_acc:.2f}%")
        print(f"  Val Macro F1: {val_macro_f1:.4f} | Val Macro Recall: {val_macro_recall:.4f} | Val QWK: {val_kappa:.4f}")
        print(f"  Current LR: {optimizer.param_groups[0]['lr']:.6f}")

        if epoch + 1 == CONFIG["head_epochs"]:
            for stage_index, block in enumerate(model.features):
                if stage_index >= len(model.features) - 2:
                    for parameter in block.parameters():
                        parameter.requires_grad = True
            optimizer = optim.AdamW(
                filter(lambda parameter: parameter.requires_grad, model.parameters()),
                lr=CONFIG["learning_rate"] * 0.1,
                weight_decay=CONFIG["weight_decay"]
            )
            scheduler = optim.lr_scheduler.ReduceLROnPlateau(
                optimizer,
                mode='min',
                factor=CONFIG["lr_scheduler_factor"],
                patience=CONFIG["lr_scheduler_patience"]
            )
            print("Stage 2: fine-tuning the final two EfficientNet feature blocks")

        # Learning rate scheduling
        scheduler.step(val_loss)

        checkpoint = {
            'epoch': epoch + 1,
            'model_state_dict': model.state_dict(),
            'optimizer_state_dict': optimizer.state_dict(),
            'val_loss': val_loss,
            'val_acc': val_acc,
            'val_macro_f1': val_macro_f1,
            'val_quadratic_kappa': val_kappa,
            'config': CONFIG,
            'class_names': CLASS_NAMES
        }
        torch.save(checkpoint, MODELS_DIR / "last_model.pth")

        # Save best model primarily by validation macro F1; quadratic kappa is the tie-breaker.
        improves = (
            val_macro_f1 > best_val_macro_f1 or
            (val_macro_f1 == best_val_macro_f1 and val_kappa > best_val_kappa)
        )
        if improves:
            best_val_macro_f1 = val_macro_f1
            best_val_kappa = val_kappa
            best_val_loss = val_loss
            best_epoch = epoch + 1
            patience_counter = 0
            checkpoint_path = MODELS_DIR / "best_model.pth"
            torch.save(checkpoint, checkpoint_path)
            print(f"  Best model saved (Val Macro F1: {val_macro_f1:.4f}, QWK: {val_kappa:.4f})")
        else:
            patience_counter += 1
            print(f"  Early stopping counter: {patience_counter}/{CONFIG['early_stopping_patience']}")

        # Early stopping
        if patience_counter >= CONFIG["early_stopping_patience"]:
            print(f"\nEarly stopping triggered at epoch {epoch+1}")
            break

    training_time = time.time() - start_time

    print("\n" + "=" * 70)
    print("TRAINING COMPLETE")
    print("=" * 70)
    print(f"Total training time: {training_time/60:.2f} minutes")
    print(f"Best model from epoch {best_epoch} with val loss: {best_val_loss:.4f}")

    # Save training history
    history_path = OUTPUTS_DIR / "training_history.json"
    with open(history_path, 'w') as f:
        json.dump(history, f, indent=2)
    print(f"Training history saved to {history_path}")

    # Plot training curves
    plot_path = OUTPUTS_DIR / "training_curves.png"
    plot_training_history(history, plot_path)

    # Save final model metadata
    metadata = {
        "model_name": "RETINOVA EfficientNet-B0",
        "version": "1.0",
        "trained_model_available": best_epoch > 0,
        "architecture": CONFIG["model_name"],
        "num_classes": CONFIG["num_classes"],
        "class_names": CLASS_NAMES,
        "image_size": CONFIG["image_size"],
        "training_date": datetime.now().isoformat(),
        "best_epoch": best_epoch,
        "best_val_loss": float(best_val_loss),
        "total_epochs_trained": len(history["train_loss"]),
        "best_val_macro_f1": float(max(history.get("val_macro_f1", [-1.0]))),
        "training_time_minutes": training_time / 60,
        "device": str(device),
        "config": CONFIG
    }

    metadata_path = MODELS_DIR / "model_metadata.json"
    with open(metadata_path, 'w') as f:
        json.dump(metadata, f, indent=2)
    print(f"Model metadata saved to {metadata_path}")

    print("\nNext steps:")
    print("  1. Run: python scripts/evaluate_model.py")
    print("  2. Start backend: python backend/app.py")
    print("  3. Open frontend to test predictions")

    return model, history

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Train RETINOVA EfficientNet-B0")
    parser.add_argument("--batch-size", type=int, default=None)
    parser.add_argument("--epochs", type=int, default=None)
    parser.add_argument("--resume", type=str, default=None)
    args = parser.parse_args()
    try:
        model, history = train_model(
            resume_path=args.resume,
            batch_size=args.batch_size,
            num_epochs=args.epochs
        )
    except Exception as e:
        print(f"\nERROR during training: {e}")
        if "out of memory" in str(e).lower():
            print("CUDA out of memory: close GPU applications or rerun with --batch-size 4.")
        import traceback
        traceback.print_exc()
        sys.exit(1)
