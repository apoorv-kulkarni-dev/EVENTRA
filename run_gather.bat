@echo off
title Gather — Event Management Server
echo ========================================================
echo  Gather — Event Management
echo  Starting FastAPI Server on http://127.0.0.1:8000
echo ========================================================

if exist ".venv\Scripts\python.exe" (
    echo Activating .venv and launching uvicorn...
    ".venv\Scripts\python.exe" -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
) else (
    echo .venv not found! Running with system python...
    python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
)
pause
