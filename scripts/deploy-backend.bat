@echo off
REM Quick deploy backend only
echo Deploying Backend to Azure...
PowerShell -ExecutionPolicy Bypass -File "%~dp0deploy-azure.ps1" -BackendOnly
pause
