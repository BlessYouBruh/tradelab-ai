@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Node.js is missing. Install Node.js 24 LTS from https://nodejs.org and reopen this launcher.
  pause
  exit /b 1
)
node.exe launcher.mjs
if errorlevel 1 (
  echo Unable to start TradeLab. Check Node.js 24 and port 8000.
  pause
  exit /b 1
)
