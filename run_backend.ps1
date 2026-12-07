# EVNTRA — Independent Backend Launcher (Express + Socket.IO + MongoDB)
$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ServerDir = Join-Path $RootDir "server"

Write-Host "========================================================" -ForegroundColor Cyan
Write-Host " EVNTRA Backend (Express + Socket.IO + MongoDB)" -ForegroundColor Green
Write-Host " Directory: $ServerDir" -ForegroundColor Gray
Write-Host "========================================================" -ForegroundColor Cyan

if (-not (Test-Path (Join-Path $ServerDir ".env")) -and (Test-Path (Join-Path $ServerDir ".env.example"))) {
    Copy-Item (Join-Path $ServerDir ".env.example") (Join-Path $ServerDir ".env")
    Write-Host "Created server/.env from .env.example" -ForegroundColor Yellow
}

if (-not (Test-Path (Join-Path $ServerDir "node_modules"))) {
    Write-Host "Installing backend dependencies..." -ForegroundColor Yellow
    npm --prefix $ServerDir install
}

npm --prefix $ServerDir run dev
