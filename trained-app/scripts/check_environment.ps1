$ErrorActionPreference = "Continue"
$root = Split-Path -Parent $PSScriptRoot
$python = Join-Path $root "venv\Scripts\python.exe"
$failed = $false

Write-Host "RETINOVA environment check" -ForegroundColor Cyan
Write-Host "Project: $root"
if (-not (Test-Path $python)) {
    Write-Host "FAIL: project environment not found at venv\Scripts\python.exe" -ForegroundColor Red
    Write-Host "Create it with: py -3.11 -m venv venv"
    exit 1
}
Write-Host "Python executable: $python"
& $python -c "import sys; print('Python version:', sys.version.split()[0])"
if ($LASTEXITCODE -ne 0) { $failed = $true }

& $python (Join-Path $PSScriptRoot "verify_environment.py")
if ($LASTEXITCODE -ne 0) { $failed = $true }

if (Get-Command nvidia-smi -ErrorAction SilentlyContinue) {
    Write-Host "`nNVIDIA driver summary:"
    nvidia-smi --query-gpu=name,driver_version,memory.total --format=csv
} else {
    Write-Host "WARNING: nvidia-smi was not found on PATH."
}
if (Test-Path (Join-Path $root "models\best_model.pth")) {
    $size = (Get-Item (Join-Path $root "models\best_model.pth")).Length
    Write-Host ("Best checkpoint: present ({0:N1} MB)" -f ($size / 1MB))
} else {
    Write-Host "FAIL: models\best_model.pth is missing." -ForegroundColor Red
    $failed = $true
}
if ($failed) { exit 1 }
Write-Host "`nEnvironment check passed." -ForegroundColor Green
