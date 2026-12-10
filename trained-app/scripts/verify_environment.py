"""Verify runtime dependencies and report CUDA availability."""

import importlib
import sys

try:
    import torch
    import torchvision
except Exception as exc:
    print(f"FAIL: PyTorch runtime: {exc}")
    sys.exit(1)

print(f"PyTorch: {torch.__version__}")
print(f"Torchvision: {torchvision.__version__}")
for module_name in (
    "fastapi",
    "uvicorn",
    "multipart",
    "PIL",
    "cv2",
    "numpy",
    "pandas",
    "matplotlib",
    "reportlab",
    "sklearn",
):
    try:
        importlib.import_module(module_name)
    except Exception as exc:
        print(f"FAIL: {module_name}: {exc}")
        sys.exit(1)

print("Required application and ML dependencies: OK")
print(f"CUDA available: {torch.cuda.is_available()}")
if torch.cuda.is_available():
    print(f"CUDA device: {torch.cuda.get_device_name(0)}")
    print(f"CUDA runtime: {torch.version.cuda}")
