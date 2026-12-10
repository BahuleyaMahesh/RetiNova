"""
RETINOVA Dataset Preparation
Processes APTOS 2019 diabetic retinopathy dataset for training.
"""

import os
import pandas as pd
import numpy as np
from pathlib import Path
from sklearn.model_selection import StratifiedShuffleSplit
import json
from collections import Counter
from PIL import Image
from hashlib import sha256
from tqdm import tqdm

# Configuration
PROJECT_ROOT = Path(__file__).parent.parent
DATASET_DIR = PROJECT_ROOT / "dataset"
OUTPUT_DIR = PROJECT_ROOT / "outputs"
SPLITS_DIR = OUTPUT_DIR / "splits"

# Class mapping
CLASS_NAMES = {
    0: "No DR",
    1: "Mild NPDR",
    2: "Moderate NPDR",
    3: "Severe NPDR",
    4: "Proliferative DR"
}

def inspect_dataset():
    """Inspect the dataset structure and contents."""
    print("=" * 70)
    print("DATASET INSPECTION")
    print("=" * 70)

    # Check CSV files
    train_csv = DATASET_DIR / "train.csv"
    test_csv = DATASET_DIR / "test.csv"

    if not train_csv.exists():
        print(f"ERROR: {train_csv} not found")
        return False

    if not test_csv.exists():
        print(f"ERROR: {test_csv} not found")
        return False

    # Load CSVs
    train_df = pd.read_csv(train_csv)
    test_df = pd.read_csv(test_csv)

    print(f"\nTrain CSV:")
    print(f"  Shape: {train_df.shape}")
    print(f"  Columns: {train_df.columns.tolist()}")
    print(f"  Sample:\n{train_df.head()}")

    print(f"\nTest CSV:")
    print(f"  Shape: {test_df.shape}")
    print(f"  Columns: {test_df.columns.tolist()}")

    # Check image directories
    train_imgs_dir = DATASET_DIR / "train_images"
    test_imgs_dir = DATASET_DIR / "test_images"

    train_imgs_count = len(list(train_imgs_dir.glob("*")))
    test_imgs_count = len(list(test_imgs_dir.glob("*")))

    print(f"\nImage directories:")
    print(f"  train_images: {train_imgs_count} files")
    print(f"  test_images: {test_imgs_count} files")

    # Class distribution
    print(f"\nClass distribution (Train):")
    class_counts = train_df['diagnosis'].value_counts().sort_index()
    for idx, count in class_counts.items():
        pct = 100 * count / len(train_df)
        print(f"  Class {idx} ({CLASS_NAMES[idx]}): {count:4d} ({pct:5.1f}%)")

    print(f"\nTotal labeled training images: {len(train_df)}")
    print(f"Total test images: {len(test_df)}")

    # Check image dimensions
    print(f"\nSampling image dimensions...")
    for i, row in train_df.head(5).iterrows():
        img_path = train_imgs_dir / f"{row['id_code']}.png"
        if img_path.exists():
            img = Image.open(img_path)
            print(f"  {row['id_code']}: {img.size}")

    return True

def check_image_validity():
    """Check for corrupt or unreadable images."""
    print("\n" + "=" * 70)
    print("IMAGE VALIDITY CHECK")
    print("=" * 70)

    train_df = pd.read_csv(DATASET_DIR / "train.csv")
    train_imgs_dir = DATASET_DIR / "train_images"

    corrupt_images = []
    hashes = {}
    duplicates = []
    dimensions = []
    valid_count = 0
    for idx, row in tqdm(train_df.iterrows(), total=len(train_df), desc="Checking labelled images"):
        img_path = train_imgs_dir / f"{row['id_code']}.png"
        if not img_path.exists():
            corrupt_images.append(f"Missing: {row['id_code']}")
        else:
            try:
                img = Image.open(img_path)
                img.verify()
                with open(img_path, "rb") as handle:
                    digest = sha256(handle.read()).hexdigest()
                if digest in hashes:
                    duplicates.append([row["id_code"], hashes[digest]])
                else:
                    hashes[digest] = row["id_code"]
                with Image.open(img_path) as opened:
                    dimensions.append({"id": row["id_code"], "width": opened.width, "height": opened.height})
                valid_count += 1
            except Exception as e:
                corrupt_images.append(f"Corrupt: {row['id_code']} - {str(e)}")

    print(f"\nValid images: {valid_count}/{len(train_df)}")
    if corrupt_images:
        print(f"Corrupt images: {len(corrupt_images)}")
        for issue in corrupt_images[:10]:
            print(f"  - {issue}")
        if len(corrupt_images) > 10:
            print(f"  ... and {len(corrupt_images) - 10} more")
    else:
        print("All images are valid!")

    print(f"Duplicate labelled image pairs: {len(duplicates)}")
    manifest_path = OUTPUT_DIR / "duplicate_images.json"
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    with open(manifest_path, "w") as handle:
        json.dump({"duplicates": duplicates[:1000], "count": len(duplicates)}, handle, indent=2)
    if dimensions:
        widths = [d["width"] for d in dimensions]
        heights = [d["height"] for d in dimensions]
        print(f"Dimensions: width {min(widths)}-{max(widths)}, height {min(heights)}-{max(heights)}")
    return corrupt_images

def create_stratified_splits():
    """Create stratified train/validation/test splits."""
    print("\n" + "=" * 70)
    print("CREATING STRATIFIED SPLITS")
    print("=" * 70)

    train_df = pd.read_csv(DATASET_DIR / "train.csv")

    # First split: separate out test set (20% of training data)
    splitter = StratifiedShuffleSplit(n_splits=1, test_size=0.2, random_state=42)
    train_idx, test_idx = next(splitter.split(train_df, train_df['diagnosis']))

    train_data = train_df.iloc[train_idx].reset_index(drop=True)
    test_data = train_df.iloc[test_idx].reset_index(drop=True)

    # Second split: separate validation from train (20% of remaining training)
    splitter2 = StratifiedShuffleSplit(n_splits=1, test_size=0.2, random_state=42)
    train_idx2, val_idx2 = next(splitter2.split(train_data, train_data['diagnosis']))

    train_split = train_data.iloc[train_idx2].reset_index(drop=True)
    val_split = train_data.iloc[val_idx2].reset_index(drop=True)

    print(f"\nSplit sizes:")
    print(f"  Train: {len(train_split)} samples")
    print(f"  Validation: {len(val_split)} samples")
    print(f"  Test: {len(test_data)} samples")

    # Print class distributions
    for split_name, split_data in [("Train", train_split), ("Validation", val_split), ("Test", test_data)]:
        print(f"\n{split_name} class distribution:")
        counts = split_data['diagnosis'].value_counts().sort_index()
        for idx, count in counts.items():
            pct = 100 * count / len(split_data)
            print(f"  Class {idx} ({CLASS_NAMES[idx]}): {count:4d} ({pct:5.1f}%)")

    # Create splits directory
    SPLITS_DIR.mkdir(parents=True, exist_ok=True)

    # Save splits
    train_split.to_csv(SPLITS_DIR / "train_split.csv", index=False)
    val_split.to_csv(SPLITS_DIR / "val_split.csv", index=False)
    test_data.to_csv(SPLITS_DIR / "test_split.csv", index=False)

    print(f"\nSplits saved to {SPLITS_DIR}")

    return train_split, val_split, test_data

def save_dataset_manifest():
    """Save comprehensive dataset manifest."""
    print("\n" + "=" * 70)
    print("SAVING DATASET MANIFEST")
    print("=" * 70)

    train_df = pd.read_csv(DATASET_DIR / "train.csv")

    dimensions = []
    for img_id in train_df["id_code"].head(100):
        path = DATASET_DIR / "train_images" / f"{img_id}.png"
        try:
            with Image.open(path) as image:
                dimensions.append([image.width, image.height])
        except Exception:
            pass
    manifest = {
        "dataset_name": "APTOS 2019 Diabetic Retinopathy",
        "total_labeled_images": len(train_df),
        "total_test_images": len(pd.read_csv(DATASET_DIR / "test.csv")),
        "class_mapping": CLASS_NAMES,
        "class_distribution": train_df['diagnosis'].value_counts().sort_index().to_dict(),
        "image_format": "PNG",
        "image_dimensions_sample": dimensions,
        "preprocessing": {
            "resize": [256, 256],
            "normalization_mean": [0.485, 0.456, 0.406],
            "normalization_std": [0.229, 0.224, 0.225],
            "augmentation": ["horizontal_flip", "vertical_flip", "rotation_15", "brightness_contrast_saturation_jitter"]
        },
        "splits": {
            "train_split": str(SPLITS_DIR / "train_split.csv"),
            "val_split": str(SPLITS_DIR / "val_split.csv"),
            "test_split": str(SPLITS_DIR / "test_split.csv")
        },
        "data_location": {
            "train_images": str(DATASET_DIR / "train_images"),
            "test_images": str(DATASET_DIR / "test_images")
        }
    }

    manifest_path = OUTPUT_DIR / "dataset_manifest.json"
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    with open(manifest_path, 'w') as f:
        json.dump(manifest, f, indent=2)

    print(f"Manifest saved to {manifest_path}")
    return manifest

def main():
    """Run complete dataset preparation."""
    print("\n" + "=" * 70)
    print("RETINOVA DATASET PREPARATION")
    print("=" * 70)

    # Inspect
    if not inspect_dataset():
        print("Dataset inspection failed!")
        return False

    # Check validity
    corrupt = check_image_validity()
    if corrupt:
        print(f"\nWARNING: Found {len(corrupt)} problematic images")

    # Create splits
    train_split, val_split, test_split = create_stratified_splits()

    # Save manifest
    manifest = save_dataset_manifest()

    print("\n" + "=" * 70)
    print("DATASET PREPARATION COMPLETE")
    print("=" * 70)
    print("\nNext steps:")
    print("  1. Run: python scripts/train_model.py")
    print("  2. Monitor training progress and GPU usage")
    print("  3. Model checkpoints will be saved to models/")
    print("  4. Evaluation metrics will be saved to outputs/")

    return True

if __name__ == "__main__":
    main()
