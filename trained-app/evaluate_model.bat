@echo off
setlocal
cd /d "%~dp0"
if not exist "venv\Scripts\python.exe" (
    echo Project Python environment not found. Run check_environment.bat and follow setup instructions.
    pause
    exit /b 1
)
if not exist "models\best_model.pth" (
    echo Best checkpoint is missing. Train the model with train_model.bat first.
    pause
    exit /b 1
)
echo Evaluating the selected checkpoint on the labelled held-out test split.
echo This command does not use or score the unlabelled competition test images.
"venv\Scripts\python.exe" "scripts\evaluate_model.py"
if errorlevel 1 (
    echo Evaluation failed. Review the error above.
    pause
    exit /b 1
)
echo Evaluation artifacts saved under outputs\evaluation.
pause
endlocal
