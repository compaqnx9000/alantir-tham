@echo off
REM Stop Alantir local frontend + backend
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0stop-local.ps1"
echo.
echo Closing in 3 seconds...
timeout /t 3 /nobreak >nul
