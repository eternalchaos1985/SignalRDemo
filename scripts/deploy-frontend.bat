@echo off
REM Quick deploy frontend only
echo Deploying Frontend to Azure...
PowerShell -ExecutionPolicy Bypass -File "%~dp0deploy-azure.ps1" -FrontendOnly
pause
