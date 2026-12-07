# Gather — Event Management Startup Script for PowerShell
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host " Gather — Event Management Dashboard" -ForegroundColor Green
Write-Host " Starting FastAPI Server at http://127.0.0.1:8000" -ForegroundColor Cyan
Write-Host " Swagger API Docs: http://127.0.0.1:8000/docs" -ForegroundColor Yellow
Write-Host "========================================================" -ForegroundColor Cyan

if (Test-Path ".venv\Scripts\Activate.ps1") {
    Write-Host "Activating virtual environment..." -ForegroundColor Gray
    & ".\.venv\Scripts\Activate.ps1"
}

uvicorn main:app --reload --host 127.0.0.1 --port 8000
