# SignalR Demo

A demonstration of real-time communication using Angular and .NET SignalR.

## Features

- **Real-time Notifications**: Toast notifications pushed from server
- **Live Chat**: Send and receive messages in real-time
- **Batch Processing**: Track background job progress with live updates
- **Connection Status**: Visual indicator of SignalR connection state

## Project Structure

```
SignalRDemo/
├── frontend/     # Angular 17 application (Port 4200)
├── backend/      # .NET 8 Web API with SignalR (Port 5000)
└── package.json  # Root scripts for running both
```

## Quick Start

1. Install dependencies:
   ```bash
   npm run install:all
   ```

2. Start both frontend and backend:
   ```bash
   npm start
   ```

3. Open http://localhost:4200

## API Endpoints

- `POST /api/demo/notify` - Send a notification
- `POST /api/demo/batch` - Start a batch job
- `POST /api/demo/simulate-api` - Simulate API call with delay

## SignalR Hub

- Hub URL: `http://localhost:5000/hubs/notifications`
- Events:
  - `ReceiveNotification` - Receive toast notifications
  - `ReceiveMessage` - Receive chat messages
  - `BatchProgress` - Receive batch job progress updates
  - `BatchCompleted` - Notification when batch job completes
