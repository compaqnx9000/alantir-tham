@echo off
REM Start Alantir local frontend + backend
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-local.ps1"
echo.
echo Closing in 5 seconds...
timeout /t 5 /nobreak >nul
