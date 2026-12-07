@echo off
title EVNTRA Frontend (React + Vite)
cd /d "%~dp0frontend"

echo ========================================================
echo  EVNTRA Frontend Server (React + Vite)
echo  Config: frontend\.env
echo ========================================================

if not exist ".env" (
    if exist ".env.example" copy ".env.example" ".env" >nul
)

if not exist "node_modules" (
    echo Installing frontend dependencies...
    call npm install
)

call npm run dev
pause
