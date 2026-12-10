@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start_retinova.ps1"
if errorlevel 1 (
    echo.
    echo RETINOVA could not start. Review the error above and the logs folder.
    pause
    exit /b 1
)
endlocal
