# EVNTRA — Independent Frontend Launcher (React + Vite)
$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$FrontendDir = Join-Path $RootDir "frontend"

Write-Host "========================================================" -ForegroundColor Cyan
Write-Host " EVNTRA Frontend (React + Vite)" -ForegroundColor Green
Write-Host " Directory: $FrontendDir" -ForegroundColor Gray
Write-Host "========================================================" -ForegroundColor Cyan

if (-not (Test-Path (Join-Path $FrontendDir ".env")) -and (Test-Path (Join-Path $FrontendDir ".env.example"))) {
    Copy-Item (Join-Path $FrontendDir ".env.example") (Join-Path $FrontendDir ".env")
    Write-Host "Created frontend/.env from .env.example" -ForegroundColor Yellow
}

if (-not (Test-Path (Join-Path $FrontendDir "node_modules"))) {
    Write-Host "Installing frontend dependencies..." -ForegroundColor Yellow
    npm --prefix $FrontendDir install
}

npm --prefix $FrontendDir run dev
