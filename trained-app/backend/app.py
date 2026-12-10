"""
RETINOVA FastAPI Backend
Serves the trained model for diabetic retinopathy prediction.
"""

import io
import os
import sys
import json
from pathlib import Path
from datetime import datetime

import torch
import torch.nn as nn
from torchvision import transforms, models
from PIL import Image
import numpy as np

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from typing import Dict, Optional

# Configuration
PROJECT_ROOT = Path(__file__).parent.parent
MODELS_DIR = PROJECT_ROOT / "models"
OUTPUTS_DIR = PROJECT_ROOT / "outputs"

CLASS_NAMES = {
    0: "No DR",
    1: "Mild NPDR",
    2: "Moderate NPDR",
    3: "Severe NPDR",
    4: "Proliferative DR"
}

# Global model state
model = None
model_metadata = None
device = None
transform = None
temperature = 1.0

# FastAPI app
app = FastAPI(
    title="RETINOVA API",
    description="Diabetic Retinopathy Classification API",
    version="1.0"
)

# Enable CORS for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Response models
class PredictionScore(BaseModel):
    class_id: int
    class_name: str
    score: float

class PredictionResult(BaseModel):
    success: bool
    prediction: Optional[Dict] = None
    model: Optional[Dict] = None
    error: Optional[str] = None

class ModelStatus(BaseModel):
    available: bool
    name: Optional[str] = None
    version: Optional[str] = None
    device: Optional[str] = None

class HealthStatus(BaseModel):
    status: str
    model_loaded: bool

def load_model():
    """Load the trained model."""
    global model, model_metadata, device, transform, temperature

    checkpoint_path = MODELS_DIR / "best_model.pth"
    metadata_path = MODELS_DIR / "model_metadata.json"

    if not checkpoint_path.exists():
        print(f"WARNING: Model checkpoint not found at {checkpoint_path}")
        return False

    # Set device
    device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
    print(f"Using device: {device}")

    # Load checkpoint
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
    temperature = float(checkpoint.get("temperature", 1.0))
    model = model.to(device)
    model.eval()

    # Setup transforms
    transform = transforms.Compose([
        transforms.Resize((256, 256)),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])
    ])

    # Load metadata
    if metadata_path.exists():
        with open(metadata_path, 'r') as f:
            model_metadata = json.load(f)
    else:
        model_metadata = {
            "name": "RETINOVA EfficientNet-B0",
            "version": "1.0"
        }

    print(f"Model loaded successfully from epoch {checkpoint.get('epoch', 'unknown')}")
    return True

def load_results_data():
    """Load saved training and evaluation artifacts for the dashboard."""
    metrics_path = OUTPUTS_DIR / "evaluation" / "test_metrics.json"
    history_path = OUTPUTS_DIR / "training_history.json"
    manifest_path = OUTPUTS_DIR / "dataset_manifest.json"
    if not metrics_path.exists() or not history_path.exists() or not manifest_path.exists():
        raise HTTPException(status_code=404, detail="Training or evaluation results are not available.")

    with open(metrics_path, "r", encoding="utf-8") as handle:
        metrics = json.load(handle)
    with open(history_path, "r", encoding="utf-8") as handle:
        history = json.load(handle)
    with open(manifest_path, "r", encoding="utf-8") as handle:
        manifest = json.load(handle)

    split_distributions = {}
    try:
        import pandas as pd
        splits_dir = OUTPUTS_DIR / "splits"
        for split_name in ("train", "val", "test"):
            frame = pd.read_csv(splits_dir / f"{split_name}_split.csv")
            counts = frame["diagnosis"].value_counts().sort_index()
            split_distributions[split_name] = {
                CLASS_NAMES[int(class_id)]: int(count)
                for class_id, count in counts.items()
            }
    except FileNotFoundError:
        split_distributions = {}

    return {
        "model": model_metadata,
        "training_history": history,
        "evaluation": metrics,
        "dataset": {
            "name": manifest.get("dataset_name"),
            "labeled_images": manifest.get("total_labeled_images"),
            "unlabeled_competition_images": manifest.get("total_test_images"),
            "class_distribution": manifest.get("class_distribution"),
            "split_distributions": split_distributions,
            "patient_identifiers_available": False
        }
    }

@app.get("/results/summary")
async def results_summary():
    return load_results_data()

@app.get("/results/assets/{asset_name}")
async def results_asset(asset_name: str):
    from fastapi.responses import FileResponse
    allowed_assets = {
        "training_curves.png",
        "validation_clinical_metrics.png",
        "confusion_matrix.png",
        "class_performance.png",
        "class_distribution.png",
        "roc_curves.png",
        "reliability_diagram.png",
    }
    if asset_name not in allowed_assets:
        raise HTTPException(status_code=404, detail="Result asset not found.")
    asset_path = OUTPUTS_DIR / ("evaluation" if asset_name not in {
        "training_curves.png", "validation_clinical_metrics.png"
    } else "") / asset_name
    if not asset_path.is_file():
        raise HTTPException(status_code=404, detail="Result asset has not been generated.")
    return FileResponse(asset_path, media_type="image/png")

def analyze_image_quality(image: Image.Image) -> dict:
    """Analyze image quality metrics."""
    # Convert to numpy array
    img_array = np.array(image)

    # Convert to grayscale for some metrics
    if len(img_array.shape) == 3:
        gray = np.array(image.convert('L'))
    else:
        gray = img_array

    # Brightness (mean pixel value)
    brightness = float(np.mean(gray))

    # Contrast (standard deviation)
    contrast = float(np.std(gray))

    # Sharpness estimate using Laplacian variance
    import cv2
    gray_cv = cv2.cvtColor(img_array, cv2.COLOR_RGB2GRAY) if len(img_array.shape) == 3 else img_array
    sharpness = float(cv2.Laplacian(gray_cv, cv2.CV_64F).var())

    # RGB channel means
    if len(img_array.shape) == 3:
        r_mean = float(np.mean(img_array[:, :, 0]))
        g_mean = float(np.mean(img_array[:, :, 1]))
        b_mean = float(np.mean(img_array[:, :, 2]))
    else:
        r_mean = g_mean = b_mean = brightness

    # Regional brightness heatmap (3x3 grid)
    h, w = gray.shape
    grid_h, grid_w = h // 3, w // 3
    heatmap = []
    for i in range(3):
        row = []
        for j in range(3):
            region = gray[i*grid_h:(i+1)*grid_h, j*grid_w:(j+1)*grid_w]
            row.append(float(np.mean(region)))
        heatmap.append(row)

    return {
        "brightness": round(brightness, 2),
        "contrast": round(contrast, 2),
        "sharpness": round(sharpness, 2),
        "rgb_means": {
            "red": round(r_mean, 2),
            "green": round(g_mean, 2),
            "blue": round(b_mean, 2)
        },
        "regional_brightness_heatmap": heatmap,
        "dimensions": {
            "width": image.width,
            "height": image.height
        }
    }

def get_histogram_data(image: Image.Image) -> dict:
    """Get histogram data for RGB and grayscale."""
    img_array = np.array(image)

    # RGB histograms
    if len(img_array.shape) == 3:
        r_hist, _ = np.histogram(img_array[:, :, 0], bins=32, range=(0, 256))
        g_hist, _ = np.histogram(img_array[:, :, 1], bins=32, range=(0, 256))
        b_hist, _ = np.histogram(img_array[:, :, 2], bins=32, range=(0, 256))
    else:
        r_hist, _ = np.histogram(img_array, bins=32, range=(0, 256))
        g_hist = r_hist.copy()
        b_hist = r_hist.copy()

    # Grayscale histogram
    gray = np.array(image.convert('L'))
    gray_hist, _ = np.histogram(gray, bins=32, range=(0, 256))

    return {
        "rgb": {
            "red": r_hist.tolist(),
            "green": g_hist.tolist(),
            "blue": b_hist.tolist()
        },
        "grayscale": gray_hist.tolist()
    }

@app.on_event("startup")
async def startup_event():
    """Load model on startup."""
    print("\n" + "=" * 50)
    print("RETINOVA API STARTING")
    print("=" * 50)
    load_model()
    print("=" * 50 + "\n")

@app.get("/health", response_model=HealthStatus)
async def health_check():
    """Check API health status."""
    return HealthStatus(
        status="healthy",
        model_loaded=model is not None
    )

@app.get("/model/status", response_model=ModelStatus)
async def model_status():
    """Check model availability status."""
    if model is None:
        return ModelStatus(available=False)

    return ModelStatus(
        available=True,
        name=model_metadata.get("name", "RETINOVA EfficientNet-B0"),
        version=model_metadata.get("version", "1.0"),
        device=str(device)
    )

@app.get("/model/metadata")
async def get_model_metadata():
    """Get detailed model information."""
    if model is None:
        raise HTTPException(status_code=503, detail="Model not loaded")

    # Load evaluation metrics if available
    eval_metrics_path = OUTPUTS_DIR / "evaluation" / "test_metrics.json"
    eval_metrics = None
    if eval_metrics_path.exists():
        with open(eval_metrics_path, 'r') as f:
            eval_metrics = json.load(f)

    return {
        "model": model_metadata,
        "evaluation": eval_metrics,
        "class_names": CLASS_NAMES
    }

@app.post("/predict", response_model=PredictionResult)
async def predict(file: UploadFile = File(...)):
    """
    Predict diabetic retinopathy severity from fundus image.

    Accepts: JPG, JPEG, PNG images
    Returns: Predicted class, all class scores, and model info
    """
    if model is None:
        return PredictionResult(
            success=False,
            error="Model not loaded. Please train the model first."
        )

    # Validate file type
    allowed_types = ["image/jpeg", "image/jpg", "image/png"]
    if file.content_type not in allowed_types:
        return PredictionResult(
            success=False,
            error=f"Invalid file type: {file.content_type}. Allowed: JPG, JPEG, PNG"
        )

    try:
        # Read image
        contents = await file.read()
        if len(contents) > 15 * 1024 * 1024:
            return PredictionResult(success=False, error="Image is too large. Maximum size is 15 MB.")
        try:
            image = Image.open(io.BytesIO(contents))
            image.verify()
        except Exception:
            return PredictionResult(success=False, error="The uploaded file is not a valid decodable image.")
        image = Image.open(io.BytesIO(contents)).convert("RGB")

        # Analyze image quality
        quality_metrics = analyze_image_quality(image)
        histogram_data = get_histogram_data(image)

        # Preprocess for model
        input_tensor = transform(image).unsqueeze(0).to(device)

        # Run inference
        with torch.no_grad():
            outputs = model(input_tensor)
            probs = torch.softmax(outputs / temperature, dim=1)
            predicted_class = torch.argmax(probs, dim=1).item()
            confidence = probs[0, predicted_class].item()

        # Get all class scores
        scores = {
            CLASS_NAMES[i]: round(probs[0, i].item(), 4)
            for i in range(5)
        }

        return PredictionResult(
            success=True,
            prediction={
                "class_id": predicted_class,
                "class_name": CLASS_NAMES[predicted_class],
                "confidence": round(confidence, 4),
                "scores": scores,
                "image_quality": quality_metrics,
                "histograms": histogram_data
            },
            model={
                "name": model_metadata.get("name", "RETINOVA EfficientNet-B0"),
                "version": model_metadata.get("version", "1.0"),
                "score_calibration": "temperature_scaled" if temperature != 1.0 else "raw_softmax"
            }
        )

    except Exception as e:
        return PredictionResult(
            success=False,
            error=f"Prediction failed: {str(e)}"
        )

@app.post("/analyze")
async def analyze_image(file: UploadFile = File(...)):
    """
    Analyze image quality without model prediction.
    Returns only image-derived metrics and histograms.
    """
    # Validate file type
    allowed_types = ["image/jpeg", "image/jpg", "image/png"]
    if file.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail="Invalid file type")

    try:
        contents = await file.read()
        image = Image.open(io.BytesIO(contents)).convert('RGB')

        quality_metrics = analyze_image_quality(image)
        histogram_data = get_histogram_data(image)

        return {
            "success": True,
            "image_quality": quality_metrics,
            "histograms": histogram_data
        }

    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }

@app.post("/generate-report")
async def generate_pdf_report(request: dict):
    """Generate a PDF without storing the uploaded image."""
    from report_generator import generate_pdf_report as build_pdf
    from fastapi.responses import FileResponse

    prediction = request.get("prediction", {})
    quality = request.get("quality", {})
    histograms = request.get("histograms", {})
    image_src = request.get("imageSrc")
    model_info = request.get("model", model_metadata or {})
    report_data = {
        "prediction": prediction,
        "quality": quality,
        "histograms": histograms,
        "image_src": image_src,
        "model_info": model_info,
    }
    report_dir = OUTPUTS_DIR / "reports"
    report_dir.mkdir(parents=True, exist_ok=True)
    report_path = report_dir / f"RETINOVA_Report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"
    build_pdf(report_data, report_path)
    return FileResponse(
        report_path,
        media_type="application/pdf",
        filename=report_path.name,
        headers={"Cache-Control": "no-store"},
    )

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)
