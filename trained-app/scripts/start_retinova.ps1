$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$python = Join-Path $root "venv\Scripts\python.exe"
$runtime = Join-Path $root ".runtime"
$logDir = Join-Path $root "logs"
$frontend = Join-Path $root "frontend"

if (-not (Test-Path $python)) {
    throw "Project Python environment not found: $python. Run check_environment.bat and follow its setup guidance."
}
if (-not (Test-Path (Join-Path $root "models\best_model.pth"))) {
    throw "Best model checkpoint is missing: models\best_model.pth. RETINOVA will not start without a trained model."
}
New-Item -ItemType Directory -Force -Path $runtime, $logDir | Out-Null

function Get-ApiStatus {
    try {
        $health = Invoke-RestMethod -Uri "http://127.0.0.1:8000/health" -TimeoutSec 2
        $status = Invoke-RestMethod -Uri "http://127.0.0.1:8000/model/status" -TimeoutSec 2
        return @{ Reachable = $true; Loaded = [bool]$status.available; Device = $status.device }
    } catch {
        return @{ Reachable = $false; Loaded = $false; Device = $null }
    }
}

$api = Get-ApiStatus
if (-not $api.Reachable) {
    Write-Host "Starting RETINOVA backend..."
    $stdout = Join-Path $logDir "backend.stdout.log"
    $stderr = Join-Path $logDir "backend.stderr.log"
    $backend = Start-Process -FilePath $python `
        -ArgumentList "`"$root\backend\app.py`"" `
        -WorkingDirectory $root -PassThru `
        -RedirectStandardOutput $stdout -RedirectStandardError $stderr
    Set-Content -Path (Join-Path $runtime "backend.pid") -Value $backend.Id
    for ($attempt = 0; $attempt -lt 45; $attempt++) {
        Start-Sleep -Seconds 2
        if (-not (Get-Process -Id $backend.Id -ErrorAction SilentlyContinue)) {
            throw "Backend exited during startup. Check logs\backend.stderr.log and logs\backend.stdout.log."
        }
        $api = Get-ApiStatus
        if ($api.Reachable) { break }
    }
}
if (-not $api.Reachable) {
    throw "Backend did not become available at http://127.0.0.1:8000. Check the logs folder."
}
if (-not $api.Loaded) {
    throw "Backend is reachable but has no loaded model. Check models\best_model.pth and the backend logs."
}

$frontendReady = $false
try {
    $null = Invoke-WebRequest -Uri "http://127.0.0.1:8080/index.html" -UseBasicParsing -TimeoutSec 2
    $frontendReady = $true
} catch { }
if (-not $frontendReady) {
    Write-Host "Starting RETINOVA frontend..."
    $stdout = Join-Path $logDir "frontend.stdout.log"
    $stderr = Join-Path $logDir "frontend.stderr.log"
    $web = Start-Process -FilePath $python `
        -ArgumentList "-m http.server 8080 --bind 127.0.0.1 --directory `"$frontend`"" `
        -WorkingDirectory $root -PassThru `
        -RedirectStandardOutput $stdout -RedirectStandardError $stderr
    Set-Content -Path (Join-Path $runtime "frontend.pid") -Value $web.Id
    for ($attempt = 0; $attempt -lt 20; $attempt++) {
        Start-Sleep -Seconds 1
        try {
            $null = Invoke-WebRequest -Uri "http://127.0.0.1:8080/index.html" -UseBasicParsing -TimeoutSec 2
            $frontendReady = $true
            break
        } catch { }
    }
}
if (-not $frontendReady) {
    throw "Frontend did not become available at http://127.0.0.1:8080. Check logs\frontend.stderr.log."
}

Write-Host "RETINOVA is ready."
Write-Host "Backend: http://127.0.0.1:8000 (device: $($api.Device))"
Write-Host "Application: http://127.0.0.1:8080/"
Write-Host "Results dashboard: http://127.0.0.1:8080/results.html"
Start-Process "http://127.0.0.1:8080/"
