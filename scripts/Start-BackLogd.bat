@echo off
cd /d "%~dp0.."
where node >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 20+ from https://nodejs.org then run this file again.
  pause
  exit /b 1
)
echo Starting BackLogd. Leave this window open while you use the app.
call npm start
pause
