# Azure Deployment Guide

This guide explains how to deploy the SignalR Demo application to Azure.

## Architecture Overview

| Component | Azure Service | Purpose |
|-----------|---------------|---------|
| Backend API + SignalR | Azure App Service | .NET 8 Web API with SignalR Hub |
| Frontend | Azure Static Web Apps | Angular SPA |

## Prerequisites

- [Azure CLI](https://docs.microsoft.com/en-us/cli/azure/install-azure-cli) installed
- Azure subscription
- GitHub repository (for CI/CD)

## Step 1: Login to Azure

```bash
az login
```

## Step 2: Create Resource Group

```bash
az group create --name signalr-demo-rg --location eastus
```

## Step 3: Deploy Backend (Azure App Service)

### Option A: Deploy via Azure CLI

```bash
# Create App Service Plan
az appservice plan create \
  --name signalr-demo-plan \
  --resource-group signalr-demo-rg \
  --sku B1 \
  --is-linux

# Create Web App
az webapp create \
  --name your-signalr-backend \
  --resource-group signalr-demo-rg \
  --plan signalr-demo-plan \
  --runtime "DOTNETCORE:8.0"

# Configure Web App settings
az webapp config appsettings set \
  --name your-signalr-backend \
  --resource-group signalr-demo-rg \
  --settings ASPNETCORE_ENVIRONMENT=Production

# Deploy from local folder
cd backend
dotnet publish -c Release -o ./publish
az webapp deploy \
  --name your-signalr-backend \
  --resource-group signalr-demo-rg \
  --src-path ./publish \
  --type zip
```

### Option B: Deploy via VS Code

1. Install the [Azure App Service extension](https://marketplace.visualstudio.com/items?itemName=ms-azuretools.vscode-azureappservice)
2. Right-click on the `backend` folder
3. Select "Deploy to Web App..."
4. Follow the prompts to create or select an App Service

## Step 4: Configure CORS on Backend

After deployment, update the CORS settings in your backend. You can either:

### Option A: Set CORS via Azure Portal
1. Go to your App Service in Azure Portal
2. Navigate to **API** → **CORS**
3. Add your frontend URL: `https://your-frontend.azurestaticapps.net`

### Option B: Update Program.cs for production

The backend already needs to be updated to accept the production frontend URL. Update `Program.cs`:

```csharp
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAngular", policy =>
    {
        policy.WithOrigins(
            "http://localhost:4200",
            "https://your-frontend.azurestaticapps.net"  // Add your production URL
        )
        .AllowAnyMethod()
        .AllowAnyHeader()
        .AllowCredentials();
    });
});
```

## Step 5: Deploy Frontend (Azure Static Web Apps)

### Option A: Deploy via Azure CLI

```bash
# Install Static Web Apps CLI
npm install -g @azure/static-web-apps-cli

# Build the frontend
cd frontend
npm ci
npm run build -- --configuration production

# Deploy to Azure Static Web Apps
swa deploy ./dist/frontend/browser \
  --deployment-token <YOUR_DEPLOYMENT_TOKEN>
```

### Option B: Deploy via Azure Portal

1. Go to [Azure Portal](https://portal.azure.com)
2. Create a new **Static Web App**
3. Connect to your GitHub repository
4. Configure build settings:
   - **App location**: `frontend`
   - **Output location**: `dist/frontend/browser`
   - **API location**: (leave empty)

### Option C: Deploy via VS Code

1. Install the [Azure Static Web Apps extension](https://marketplace.visualstudio.com/items?itemName=ms-azuretools.vscode-azurestaticwebapps)
2. Open the Command Palette (`Ctrl+Shift+P`)
3. Run "Azure Static Web Apps: Create Static Web App..."
4. Follow the prompts

## Step 6: Update Frontend Environment

After deploying the backend, update the production environment file:

**File:** `frontend/src/environments/environment.prod.ts`

```typescript
export const environment = {
  production: true,
  apiUrl: 'https://your-signalr-backend.azurewebsites.net',
  hubUrl: 'https://your-signalr-backend.azurewebsites.net/hubs/notifications'
};
```

Then rebuild and redeploy the frontend.

## Step 7: Configure GitHub Actions (Optional)

For automated deployments:

### Backend Secrets
1. Go to your App Service → **Deployment Center** → **Manage publish profile**
2. Download the publish profile
3. In GitHub repo, go to **Settings** → **Secrets and variables** → **Actions**
4. Create secret: `AZURE_WEBAPP_PUBLISH_PROFILE` with the publish profile content

### Frontend Secrets
1. Go to your Static Web App → **Manage deployment token**
2. Copy the token
3. In GitHub repo, create secret: `AZURE_STATIC_WEB_APPS_API_TOKEN`

## Optional: Use Azure SignalR Service

For better scalability, you can use Azure SignalR Service:

```bash
# Create Azure SignalR Service
az signalr create \
  --name your-signalr-service \
  --resource-group signalr-demo-rg \
  --sku Free_F1 \
  --service-mode Default

# Get connection string
az signalr key list \
  --name your-signalr-service \
  --resource-group signalr-demo-rg \
  --query primaryConnectionString -o tsv
```

Then update your backend:

1. Add NuGet package: `Microsoft.Azure.SignalR`
2. Update `Program.cs`:
   ```csharp
   builder.Services.AddSignalR().AddAzureSignalR();
   ```
3. Add connection string to App Service configuration:
   ```bash
   az webapp config connection-string set \
     --name your-signalr-backend \
     --resource-group signalr-demo-rg \
     --settings Azure:SignalR:ConnectionString="<your-connection-string>" \
     --connection-string-type Custom
   ```

## Troubleshooting

### SignalR Connection Issues
- Ensure WebSockets are enabled on App Service:
  ```bash
  az webapp config set \
    --name your-signalr-backend \
    --resource-group signalr-demo-rg \
    --web-sockets-enabled true
  ```

### CORS Errors
- Double-check the allowed origins include your frontend URL
- Ensure `AllowCredentials()` is called (required for SignalR)

### 502 Bad Gateway
- Check App Service logs:
  ```bash
  az webapp log tail --name your-signalr-backend --resource-group signalr-demo-rg
  ```

## Clean Up Resources

When you're done, delete all resources:

```bash
az group delete --name signalr-demo-rg --yes --no-wait
```

## Cost Estimation

| Service | SKU | Estimated Monthly Cost |
|---------|-----|------------------------|
| App Service | B1 | ~$13/month |
| Static Web Apps | Free | $0 |
| **Total** | | ~$13/month |

For production, consider upgrading to S1 or P1 App Service plans for better performance.
