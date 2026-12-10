$ErrorActionPreference = "Stop"
$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$runtime = Join-Path $root ".runtime"

foreach ($service in @("frontend", "backend")) {
    $pidPath = Join-Path $runtime "$service.pid"
    if (-not (Test-Path $pidPath)) {
        Write-Host "${service}: no process started by this RETINOVA session."
        continue
    }

    $processId = 0
    if (-not [int]::TryParse((Get-Content $pidPath -Raw).Trim(), [ref]$processId)) {
        Write-Warning "Ignoring invalid PID file: $pidPath"
        Remove-Item -LiteralPath $pidPath -Force
        continue
    }
    $process = Get-CimInstance Win32_Process -Filter "ProcessId = $processId" -ErrorAction SilentlyContinue
    if ($process -and $process.CommandLine -and $process.CommandLine.IndexOf($root, [StringComparison]::OrdinalIgnoreCase) -ge 0) {
        Stop-Process -Id $processId -ErrorAction Stop
        Write-Host "Stopped RETINOVA $service (PID $processId)."
    } elseif ($process) {
        Write-Warning "PID $processId no longer matches this project path; left it running."
    } else {
        Write-Host "$service process already stopped."
    }
    Remove-Item -LiteralPath $pidPath -Force -ErrorAction SilentlyContinue
}
