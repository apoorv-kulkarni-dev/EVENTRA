@echo off
title EVNTRA Backend (Express + Socket.IO)
cd /d "%~dp0server"

echo ========================================================
echo  EVNTRA Backend Server (Express + Socket.IO + MongoDB)
echo  Config: server\.env
echo ========================================================

if not exist ".env" (
    if exist ".env.example" copy ".env.example" ".env" >nul
)

if not exist "node_modules" (
    echo Installing backend dependencies...
    call npm install
)

call npm run dev
pause
