@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\check_environment.ps1"
if errorlevel 1 (
    echo.
    echo Environment check failed. Resolve the reported issue before starting RETINOVA.
    pause
    exit /b 1
)
echo.
pause
endlocal
