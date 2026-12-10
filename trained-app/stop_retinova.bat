@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\stop_retinova.ps1"
if errorlevel 1 (
    echo.
    echo One or more RETINOVA processes could not be stopped safely.
    pause
    exit /b 1
)
echo.
echo RETINOVA shutdown complete.
pause
endlocal
