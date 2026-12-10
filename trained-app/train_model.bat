@echo off
setlocal
cd /d "%~dp0"
if not exist "venv\Scripts\python.exe" (
    echo Project Python environment not found. Run check_environment.bat and follow setup instructions.
    pause
    exit /b 1
)
if exist "models\last_model.pth" (
    echo Resuming explicitly requested training from models\last_model.pth
    "venv\Scripts\python.exe" "scripts\train_model.py" --resume "models\last_model.pth"
) else (
    echo Starting explicitly requested training from scratch.
    "venv\Scripts\python.exe" "scripts\train_model.py"
)
if errorlevel 1 (
    echo Training failed. Review the error above. The existing best checkpoint is preserved.
    pause
    exit /b 1
)
echo Training command completed. Review models\model_metadata.json and outputs\training_history.json.
pause
endlocal
