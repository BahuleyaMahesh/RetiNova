# RETINOVA

RETINOVA is a local research application for five-class diabetic-retinopathy image classification. It combines a trained EfficientNet-B0 model, image-derived measurements and charts, and a downloadable PDF report. The model output is an AI-generated research prediction, not a medical diagnosis; RETINOVA is not clinically validated.

## Run the application (Windows)

The normal start command loads the existing `models\best_model.pth`; it does **not** train or evaluate the model.

1. Double-click `check_environment.bat` to verify Python, installed dependencies, CUDA/GPU visibility, and the checkpoint.
2. Double-click `start_retinova.bat`.
3. Use the opened page at <http://127.0.0.1:8080/>. The results dashboard is at <http://127.0.0.1:8080/results.html>.
4. Upload one JPG, JPEG, or PNG fundus image. The page previews it, calculates image metrics and visualizations, and requests a five-class prediction from the saved model.
5. Select **Download PDF Report** to download a report with the current image analysis and model output.
6. Double-click `stop_retinova.bat` to stop only the backend/frontend processes started by RETINOVA.

Backend API: <http://127.0.0.1:8000/docs>. Logs and process IDs are stored in `logs\` and `.runtime\`. No patient record or uploaded image file is persisted by prediction; generated PDF reports are saved under `outputs\reports\` before being returned for download.

The web UI and dashboard require the local backend to be running. Do not open the HTML files directly from disk; use the local application URL.

## Environment installation

The delivered project environment is `venv\` and was verified with Python 3.11.9, PyTorch 2.11.0+cu128, and torchvision 0.26.0+cu128. A compatible NVIDIA driver and CUDA-capable GPU are needed for GPU inference/training; inference falls back to CPU if CUDA is unavailable.

To recreate the environment:

```bat
py -3.11 -m venv venv
venv\Scripts\python.exe -m pip install --upgrade pip
venv\Scripts\python.exe -m pip install torch torchvision --index-url https://download.pytorch.org/whl/cu128
venv\Scripts\python.exe -m pip install -r requirements.txt
```

Verify CUDA and the detected GPU:

```bat
venv\Scripts\python.exe -c "import torch; print('PyTorch:', torch.__version__); print('CUDA:', torch.cuda.is_available()); print('GPU:', torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'CPU fallback')"
nvidia-smi
```

The GPU used for the completed training run was an NVIDIA RTX 4060 Laptop GPU with 8 GB VRAM. It was not an RTX 4070. Training was run with CUDA available; the training history and model metadata record the run configuration and device.

## Project layout

```text
backend\app.py                 FastAPI inference, image-analysis, and results API
backend\report_generator.py    PDF report generation
frontend\index.html            Image upload and analysis UI
frontend\results.html          Results dashboard using saved evaluation artifacts
models\best_model.pth          Best validation-selected checkpoint (epoch 26)
models\last_model.pth          Final training checkpoint (epoch 30)
models\model_config.json       Inference input, class order, and calibration
models\model_metadata.json     Training and model metadata
outputs\training_history.json  Recorded values for all 30 completed epochs
outputs\evaluation\            Held-out test metrics, report, and plots
outputs\splits\                Stratified train/validation/test CSV splits
scripts\prepare_dataset.py     Dataset validation and split generation
scripts\train_model.py         Staged training and checkpoint resume
scripts\evaluate_model.py      Final labelled-test evaluation
scripts\verify_environment.py  Runtime dependency and CUDA verification
```

The original dataset is not included in this project folder. The labelled APTOS 2019 images/CSV are required to prepare data, train again, or rerun evaluation. The saved model and saved evaluation artifacts are sufficient to run the application and dashboard.

## Architecture and preprocessing

- **Architecture:** torchvision EfficientNet-B0, ImageNet-pretrained backbone, dropout 0.3, linear five-class head.
- **Input:** RGB image resized to 256 × 256, converted to tensor, normalized by ImageNet mean `[0.485, 0.456, 0.406]` and standard deviation `[0.229, 0.224, 0.225]`.
- **Output class order:** No DR; Mild NPDR; Moderate NPDR; Severe NPDR; Proliferative DR (PDR).
- **Inference calibration:** temperature scaling, temperature 0.6693625, fitted on validation logits only. Scores are model outputs and are not clinical probabilities.
- **Image analysis:** brightness, contrast, Laplacian-variance sharpness, RGB means/histograms, grayscale histogram, and 3 × 3 regional brightness grid are calculated from the uploaded image itself.

Training used an initial frozen-backbone classification-head stage followed by fine-tuning of the final two backbone blocks, weighted sampling for class imbalance, cross-entropy loss, mixed precision when CUDA was available, and validation macro-F1 checkpoint selection (quadratic kappa as tie-breaker). Validation loss drove the learning-rate scheduler.

## Dataset and split methodology

The labelled APTOS 2019 set contains 3,662 images and was split once, stratified by grade:

| Split | Images | Purpose |
|---|---:|---|
| Train | 2,343 | Model fitting |
| Validation | 586 | Checkpoint selection and temperature scaling |
| Held-out test | 733 | Final evaluation |

Labelled class counts for the full dataset: No DR 1,805; Mild NPDR 370; Moderate NPDR 999; Severe NPDR 193; PDR 295. The separate 1,928-image APTOS competition test set is unlabelled and was not used for accuracy or other evaluation metrics.

No patient identifiers were available, so patient-independent split separation cannot be confirmed.

## Actual training and test results

Training completed for 30 epochs in 142.46 minutes on CUDA. The selected checkpoint is epoch 26 (validation macro-F1 **0.6183**, validation QWK **0.8408**, validation accuracy **75.77%**). All 30 training/validation epoch records are in `outputs\training_history.json`.
The first epoch record was restored from the original run's console output at its displayed precision after a Windows console-encoding interruption; later epoch records were saved by the training process.

The following are results on the **labelled held-out test split only** (n = 733), not validation results:

| Metric | Test result |
|---|---:|
| Accuracy | 71.90% |
| Macro precision | 0.5646 |
| Macro recall | 0.5945 |
| Macro F1 | 0.5635 |
| Weighted F1 | 0.7220 |
| Quadratic weighted kappa | 0.7942 |
| Macro one-vs-rest ROC-AUC | 0.9101 |

| Test class | Precision | Recall | F1 | Support |
|---|---:|---:|---:|---:|
| No DR | 0.9173 | 0.9529 | 0.9348 | 361 |
| Mild NPDR | 0.3909 | 0.5811 | 0.4674 | 74 |
| Moderate NPDR | 0.7863 | 0.4600 | 0.5804 | 200 |
| Severe NPDR | 0.3519 | 0.4872 | 0.4086 | 39 |
| Proliferative DR | 0.3766 | 0.4915 | 0.4265 | 59 |

The 95% bootstrap intervals saved with the evaluation are accuracy `[0.6876, 0.7531]`, macro-F1 `[0.5191, 0.6069]`, and quadratic kappa `[0.7595, 0.8272]` (1,000 resamples, seed 42). Calibration temperature was fitted on validation data only; validation ECE was 0.0413.

The results dashboard clearly labels validation and test values and displays the saved curves, confusion matrix, class metrics/distribution, ROC plot, and test-set error review for Severe NPDR and PDR. Training macro-F1 was not recorded per epoch, so no training macro-F1 curve is claimed or synthesized.

## Explicit training and evaluation

Training is not part of normal application startup. To explicitly train or resume, double-click `train_model.bat`. It resumes from `models\last_model.pth` when present; otherwise it starts from scratch. To extend a completed 30-epoch run, use a command prompt and set a higher epoch ceiling, for example:

```bat
venv\Scripts\python.exe scripts\train_model.py --resume models\last_model.pth --epochs 40
```

The best checkpoint is selected by validation macro-F1 with QWK tie-break and is not replaced by a worse epoch. A completed checkpoint at the configured epoch limit is reported as complete without rewriting metadata.

To explicitly run evaluation, double-click `evaluate_model.bat`, or run:

```bat
venv\Scripts\python.exe scripts\evaluate_model.py
```

This evaluates the selected checkpoint on the labelled held-out test split and writes `outputs\evaluation\`. Do not use those test results to tune the model. The competition test images are not part of this evaluation.

## Reports and results files

The generated PDF includes RETINOVA branding/date, the uploaded image, image quality measures, RGB and grayscale analyses, the regional-brightness heatmap, five-class scores and chart, model/version information, held-out test metrics and per-class results, methodology, and research-use limitations.

Important saved artifacts:

- `models\best_model.pth`, `models\last_model.pth`
- `models\model_config.json`, `models\model_metadata.json`
- `outputs\training_history.json`, `outputs\training_curves.png`
- `outputs\evaluation\test_metrics.json`
- `outputs\evaluation\classification_report.txt`
- `outputs\evaluation\confusion_matrix.png`
- `outputs\evaluation\class_performance.png`
- `outputs\evaluation\class_distribution.png`
- `outputs\evaluation\roc_curves.png`
- `outputs\evaluation\reliability_diagram.png`
- `outputs\evaluation\misclassified_images.csv`

## Troubleshooting

- **Environment check fails:** Run `check_environment.bat`; install the dependencies into the project `venv` using the commands above. Keep the Python and PyTorch versions compatible.
- **CUDA is unavailable:** Check `nvidia-smi`, install/update the NVIDIA driver, and ensure the CUDA-enabled PyTorch wheel is installed. CPU inference remains available but is slower.
- **Model is unavailable:** Confirm `models\best_model.pth` exists and read `logs\backend.stderr.log` / `logs\backend.stdout.log`.
- **Backend/frontend port conflict:** RETINOVA uses `127.0.0.1:8000` and `127.0.0.1:8080`. Stop an existing RETINOVA instance with `stop_retinova.bat`; do not terminate unrelated processes.
- **Dashboard says results are unavailable:** Start the backend with `start_retinova.bat` and confirm `outputs\training_history.json`, `outputs\dataset_manifest.json`, and `outputs\evaluation\test_metrics.json` exist.
- **Training out of GPU memory:** Run training explicitly with a smaller batch size, for example `venv\Scripts\python.exe scripts\train_model.py --resume models\last_model.pth --batch-size 4`.
- **Report generation fails:** Confirm the backend is running and check its log files. Report generation needs the uploaded image analysis and currently selected model output.

## Safety and intended use

RETINOVA is a research/educational demonstration and has not been clinically validated or approved. It can make errors, particularly on minority grades in this test set. It must not be used to diagnose, triage, or guide treatment. Consult a qualified eye-care professional for medical concerns.
