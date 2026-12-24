@echo off
if not exist "%~dp0gacha-hub.ps1" (
    echo Unzip the whole folder first: right-click the .zip, choose "Extract All", then run this file from the new folder.
    echo.
    pause
    exit /b
)
cd /d "%~dp0"
rem Installs the newest version of Gacha Hub. Your games, pulls and settings are kept.
rem Everything runs from one block, because the update may replace this file while it runs.
(
    powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0gacha-hub.ps1" -Do update -Games hub
    echo.
    pause
    exit /b
)
