# SignalR Demo - Azure Deployment Script
# Run this script in PowerShell as Administrator (for Azure CLI installation if needed)

param(
    [string]$ResourceGroup = "SignalRDemo_group",
    [string]$Location = "canadacentral",
    [string]$BackendAppName = "SignalRDemo",
    [string]$FrontendAppName = "signalr-demo-frontend",
    [string]$AppServicePlan = "ASP-SignalRDemogroup-9686",
    [switch]$BackendOnly,
    [switch]$FrontendOnly,
    [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"
$RootPath = Split-Path -Parent $PSScriptRoot
if (-not $RootPath) { $RootPath = Get-Location }

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  SignalR Demo - Azure Deployment" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Check for Azure CLI
function Test-AzureCLI {
    try {
        $null = az --version 2>$null
        return $true
    } catch {
        return $false
    }
}

function Install-AzureCLI {
    Write-Host "Azure CLI not found. Installing..." -ForegroundColor Yellow
    
    # Download and install Azure CLI
    $installerUrl = "https://aka.ms/installazurecliwindows"
    $installerPath = "$env:TEMP\AzureCLI.msi"
    
    Write-Host "Downloading Azure CLI installer..."
    Invoke-WebRequest -Uri $installerUrl -OutFile $installerPath
    
    Write-Host "Installing Azure CLI (this may take a few minutes)..."
    Start-Process msiexec.exe -Wait -ArgumentList "/I $installerPath /quiet"
    
    # Refresh PATH
    $env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")
    
    Write-Host "Azure CLI installed successfully!" -ForegroundColor Green
}

# Check and install Azure CLI if needed
if (-not (Test-AzureCLI)) {
    $install = Read-Host "Azure CLI is not installed. Install it now? (y/n)"
    if ($install -eq "y") {
        Install-AzureCLI
    } else {
        Write-Host "Azure CLI is required for deployment. Exiting." -ForegroundColor Red
        exit 1
    }
}

# Login to Azure
Write-Host ""
Write-Host "Checking Azure login status..." -ForegroundColor Yellow
$account = az account show 2>$null | ConvertFrom-Json
if (-not $account) {
    Write-Host "Please login to Azure..." -ForegroundColor Yellow
    az login
}
Write-Host "Logged in as: $($account.user.name)" -ForegroundColor Green
Write-Host "Subscription: $($account.name)" -ForegroundColor Green
Write-Host "Resource Group: $ResourceGroup" -ForegroundColor Green
Write-Host "Backend App: $BackendAppName" -ForegroundColor Green

# Deploy Backend
function Deploy-Backend {
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "  Deploying Backend" -ForegroundColor Cyan
    Write-Host "========================================" -ForegroundColor Cyan
    
    $backendPath = Join-Path $RootPath "backend"
    $publishPath = Join-Path $backendPath "publish"
    
    if (-not $SkipBuild) {
        Write-Host "Building backend..." -ForegroundColor Yellow
        Push-Location $backendPath
        dotnet publish -c Release -o ./publish
        Pop-Location
    }
    
    # Check if App Service exists
    $existingAppJson = az webapp show --name $BackendAppName --resource-group $ResourceGroup 2>$null
    
    if (-not $existingAppJson) {
        Write-Host "Creating Azure resources..." -ForegroundColor Yellow
        
        # Create resource group
        az group create --name $ResourceGroup --location $Location
        
        # Create App Service Plan
        az appservice plan create `
            --name $AppServicePlan `
            --resource-group $ResourceGroup `
            --sku B1 `
            --is-linux
        
        # Create Web App
        az webapp create `
            --name $BackendAppName `
            --resource-group $ResourceGroup `
            --plan $AppServicePlan `
            --runtime "DOTNETCORE:8.0"
    } else {
        Write-Host "Using existing App Service: $BackendAppName" -ForegroundColor Green
    }
    
    Write-Host "Deploying to Azure App Service..." -ForegroundColor Yellow
    
    # Create zip file
    $zipPath = Join-Path $backendPath "deploy.zip"
    if (Test-Path $zipPath) { Remove-Item $zipPath }
    Compress-Archive -Path "$publishPath\*" -DestinationPath $zipPath
    
    # Deploy
    az webapp deployment source config-zip `
        --name $BackendAppName `
        --resource-group $ResourceGroup `
        --src $zipPath
    
    # Enable WebSockets (required for SignalR)
    az webapp config set `
        --name $BackendAppName `
        --resource-group $ResourceGroup `
        --web-sockets-enabled true
    
    # Set environment
    az webapp config appsettings set `
        --name $BackendAppName `
        --resource-group $ResourceGroup `
        --settings ASPNETCORE_ENVIRONMENT=Production
    
    # Clean up
    Remove-Item $zipPath
    
    # Get actual URL from Azure
    $backendUrl = az webapp show --name $BackendAppName --resource-group $ResourceGroup --query "defaultHostName" -o tsv
    $backendUrl = "https://$backendUrl"
    
    Write-Host ""
    Write-Host "Backend deployed successfully!" -ForegroundColor Green
    Write-Host "URL: $backendUrl" -ForegroundColor Cyan
    
    return $backendUrl
}

# Deploy Frontend
function Deploy-Frontend {
    param([string]$BackendUrl)
    
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host "  Deploying Frontend" -ForegroundColor Cyan
    Write-Host "========================================" -ForegroundColor Cyan
    
    $frontendPath = Join-Path $RootPath "frontend"
    
    # Update environment.prod.ts with backend URL
    if ($BackendUrl) {
        $envProdPath = Join-Path $frontendPath "src\environments\environment.prod.ts"
        $envContent = @"
export const environment = {
  production: true,
  apiUrl: '$BackendUrl',
  hubUrl: '$BackendUrl/hubs/notifications'
};
"@
        Set-Content -Path $envProdPath -Value $envContent
        Write-Host "Updated environment.prod.ts with backend URL" -ForegroundColor Green
    }
    
    if (-not $SkipBuild) {
        Write-Host "Building frontend..." -ForegroundColor Yellow
        Push-Location $frontendPath
        npm ci
        npm run build -- --configuration production
        Pop-Location
    }
    
    # Check if Static Web App exists
    $swaExists = az staticwebapp show --name $FrontendAppName --resource-group $ResourceGroup 2>$null
    
    if (-not $swaExists) {
        Write-Host "Creating Azure Static Web App..." -ForegroundColor Yellow
        
        az staticwebapp create `
            --name $FrontendAppName `
            --resource-group $ResourceGroup `
            --location $Location `
            --sku Free
    }
    
    # Get deployment token
    $token = az staticwebapp secrets list `
        --name $FrontendAppName `
        --resource-group $ResourceGroup `
        --query "properties.apiKey" -o tsv
    
    # Install SWA CLI if needed
    $swaInstalled = npm list -g @azure/static-web-apps-cli 2>$null
    if (-not $swaInstalled) {
        Write-Host "Installing SWA CLI..." -ForegroundColor Yellow
        npm install -g @azure/static-web-apps-cli
    }
    
    # Deploy using SWA CLI
    Write-Host "Deploying to Azure Static Web Apps..." -ForegroundColor Yellow
    $outputPath = Join-Path $frontendPath "dist\frontend\browser"
    
    swa deploy $outputPath `
        --deployment-token $token `
        --env production
    
    # Get the frontend URL
    $frontendUrl = az staticwebapp show `
        --name $FrontendAppName `
        --resource-group $ResourceGroup `
        --query "defaultHostname" -o tsv
    
    $frontendUrl = "https://$frontendUrl"
    
    Write-Host ""
    Write-Host "Frontend deployed successfully!" -ForegroundColor Green
    Write-Host "URL: $frontendUrl" -ForegroundColor Cyan
    
    return $frontendUrl
}

# Configure CORS
function Set-BackendCORS {
    param([string]$FrontendUrl)
    
    Write-Host ""
    Write-Host "Configuring CORS on backend..." -ForegroundColor Yellow
    
    az webapp cors add `
        --name $BackendAppName `
        --resource-group $ResourceGroup `
        --allowed-origins $FrontendUrl "http://localhost:4200"
    
    Write-Host "CORS configured successfully!" -ForegroundColor Green
}

# Main deployment logic
$backendUrl = $null
$frontendUrl = $null

if (-not $FrontendOnly) {
    $backendUrl = Deploy-Backend
}

if (-not $BackendOnly) {
    if (-not $backendUrl) {
        $backendUrl = "https://$BackendAppName.azurewebsites.net"
    }
    $frontendUrl = Deploy-Frontend -BackendUrl $backendUrl
    
    # Configure CORS
    if ($frontendUrl) {
        Set-BackendCORS -FrontendUrl $frontendUrl
    }
}

# Summary
Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Deployment Complete!" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
if ($backendUrl) {
    Write-Host "Backend URL:  $backendUrl" -ForegroundColor Green
    Write-Host "Swagger UI:   $backendUrl/" -ForegroundColor Green
    Write-Host "SignalR Hub:  $backendUrl/hubs/notifications" -ForegroundColor Green
}
if ($frontendUrl) {
    Write-Host "Frontend URL: $frontendUrl" -ForegroundColor Green
}
Write-Host ""
