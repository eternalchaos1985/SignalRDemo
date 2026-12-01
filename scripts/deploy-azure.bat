@echo off
REM SignalR Demo - Azure Deployment Script
REM This batch file wraps the PowerShell deployment script

echo ========================================
echo   SignalR Demo - Azure Deployment
echo ========================================
echo.

REM Check if running as admin (needed for Azure CLI installation)
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo WARNING: Not running as Administrator.
    echo If Azure CLI is not installed, you may need to run as Administrator.
    echo.
)

REM Parse arguments
set ARGS=
if "%1"=="backend" set ARGS=-BackendOnly
if "%1"=="frontend" set ARGS=-FrontendOnly
if "%1"=="skip-build" set ARGS=-SkipBuild

REM Run PowerShell script
PowerShell -ExecutionPolicy Bypass -File "%~dp0deploy-azure.ps1" %ARGS%

echo.
pause
