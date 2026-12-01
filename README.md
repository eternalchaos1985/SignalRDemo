# SignalR Real-Time Demo (Angular 17 + .NET 8)

A full-stack demonstration of real-time bi-directional communication using **Angular 17** and **ASP.NET Core 8 SignalR** (supporting both local SignalR and Azure SignalR Service), complete with live notifications, multi-client chat, background batch job progress streaming, Docker support, and Azure deployment automation.

---

## ✨ Features

- **Real-Time Toast Notifications**: Server-pushed alerts (`success`, `info`, `warning`, `error`) broadcast to connected clients.
- **Multi-Client Live Chat**: Instant messaging across multiple connected browser sessions via SignalR hubs.
- **Background Batch Processing**: Trigger asynchronous backend jobs and stream live step-by-step progress & completion events to the UI.
- **API-Triggered Push Events**: Demonstrates REST API calls triggering real-time SignalR broadcasts.
- **Connection State Telemetry**: Visual indicator for connected, reconnecting, and disconnected hub states.
- **Azure SignalR Ready**: Automatically switches to Azure SignalR Service when `Azure:SignalR:ConnectionString` is configured, falling back seamlessly to local SignalR for development.

---

## 📁 Project Structure

```text
SignalRDemo/
├── frontend/                 # Angular 17 SPA (Port 4200)
├── backend/                  # .NET 8 Web API + SignalR Hub + Swagger UI (Port 5000)
│   ├── Controllers/          # REST endpoints triggering SignalR events
│   ├── Hubs/                 # NotificationHub (/hubs/notifications)
│   ├── Services/             # Background BatchProcessingService
│   └── Dockerfile            # Container build for the .NET 8 backend
├── scripts/                  # PowerShell & Batch Azure deployment scripts
├── AZURE_DEPLOYMENT.md       # Step-by-step Azure App Service & Static Web Apps guide
├── DEMO_SCRIPT.md            # Guided live walkthrough & presenter script
└── package.json              # Root scripts to run frontend and backend together
```

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ & npm 9+
- .NET 8 SDK

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Run Locally (Frontend + Backend)
```bash
npm start
```
- **Frontend**: `http://localhost:4200`
- **Backend / Swagger UI**: `http://localhost:5000`
- **SignalR Hub**: `http://localhost:5000/hubs/notifications`

### 3. Run with Docker (Backend)
```bash
cd backend
docker build -t signalr-demo-backend .
docker run -p 5000:8080 signalr-demo-backend
```

---

## 🔌 API & SignalR Reference

### REST Endpoints
- `POST /api/demo/notify` — Broadcast a real-time toast notification
- `POST /api/demo/batch` — Start a simulated background batch job with live progress updates
- `POST /api/demo/simulate-api` — Simulate a delayed REST call with SignalR status notifications

### SignalR Hub (`/hubs/notifications`)
| Event | Description |
|-------|-------------|
| `ReceiveNotification` | Real-time toast notification payload |
| `ReceiveMessage` | Multi-client chat message broadcast |
| `BatchProgress` | Incremental progress update for running batch jobs |
| `BatchCompleted` | Completion event emitted when a batch job finishes |

---

## 📚 Additional Documentation

- [DEMO_SCRIPT.md](DEMO_SCRIPT.md) — Live demo walkthrough script
- [AZURE_DEPLOYMENT.md](AZURE_DEPLOYMENT.md) — Deploying to Azure App Service, Azure SignalR Service, and Azure Static Web Apps
