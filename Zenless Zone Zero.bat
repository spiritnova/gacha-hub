@echo off
rem Drop a backup file from another tracker on this file to add its pulls
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0gacha-hub.ps1" -Page zzz -Import "%~1"
if errorlevel 1 (
    echo.
    echo Something went wrong - see the message above.
    pause
)
