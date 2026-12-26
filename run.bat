@echo off
title InputLock
cd /d "%~dp0"
if not exist node_modules (
  echo Installing dependencies (first run only)...
  call npm install
  if errorlevel 1 pause & exit /b 1
)
echo Starting InputLock...
call npm run dev
if errorlevel 1 pause
