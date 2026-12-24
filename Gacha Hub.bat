@echo off
if not exist "%~dp0gacha-hub.ps1" (
    echo Unzip the whole folder first: right-click the .zip, choose "Extract All", then run this file from the new folder.
    echo.
    pause
    exit /b
)
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0gacha-hub.ps1" -Page hub %*
if errorlevel 1 (
    echo.
    echo Something went wrong - see the message above.
    pause
)
