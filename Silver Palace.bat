@echo off
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0gacha-hub.ps1" -Page silver-palace %*
if errorlevel 1 (
    echo.
    echo Something went wrong - see the message above.
    pause
)
