import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterOutlet, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { SignalRService, Notification, ChatMessage, BatchProgress } from './services/signalr.service';
import { DemoApiService } from './services/demo-api.service';
import * as signalR from '@microsoft/signalr';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterOutlet],
  template: `
    <router-outlet></router-outlet>
    @if (!isCheckersRoute) {
    <div class="app-container">
      <!-- Header -->
      <header class="header">
        <h1>🚀 SignalR Demo</h1>
        <div class="connection-status" [class]="connectionClass">
          <span class="status-dot"></span>
          {{ connectionText }}
        </div>
      </header>

      <!-- Toast Container -->
      <div class="toast-container">
        @for (toast of toasts; track toast.id) {
          <div class="toast" [class]="'toast-' + toast.type" (click)="removeToast(toast.id)">
            <div class="toast-icon">{{ getToastIcon(toast.type) }}</div>
            <div class="toast-content">
              <div class="toast-title">{{ toast.title }}</div>
              <div class="toast-message">{{ toast.message }}</div>
            </div>
          </div>
        }
      </div>

      <main class="main-content">
        <!-- Notifications Section -->
        <section class="card">
          <h2>📬 Send Notifications</h2>
          <p class="description">Push real-time notifications to connected clients</p>
          
          <div class="form-row">
            <div class="form-group">
              <label>Notification Type</label>
              <select [(ngModel)]="notification.type">
                <option value="info">Info</option>
                <option value="success">Success</option>
                <option value="warning">Warning</option>
                <option value="error">Error</option>
              </select>
            </div>
            
            <div class="form-group">
              <label>Send To</label>
              <select [(ngModel)]="notification.target">
                <option value="all">All Clients</option>
                <option value="me">Only Me</option>
              </select>
            </div>
          </div>
          
          <div class="form-group">
            <label>Title</label>
            <input type="text" [(ngModel)]="notification.title" placeholder="Notification title">
          </div>
          
          <div class="form-group">
            <label>Message</label>
            <input type="text" [(ngModel)]="notification.message" placeholder="Notification message">
          </div>
          
          <button class="btn btn-primary" (click)="sendNotification()">
            Send Notification
          </button>
        </section>

        <!-- Chat Section -->
        <section class="card">
          <h2>💬 Live Chat</h2>
          <p class="description">Real-time messaging between connected clients</p>
          
          <div class="form-row">
            <div class="form-group">
              <label>Your Name</label>
              <input type="text" [(ngModel)]="chat.username" placeholder="Enter your name">
            </div>
            <div class="form-group">
              <label>Translate To</label>
              <select [(ngModel)]="chat.targetLanguage">
                @for (lang of chatLanguages; track lang.code) {
                  <option [value]="lang.code">{{ lang.name }}</option>
                }
              </select>
            </div>
          </div>
          
          <div class="chat-messages">
            @for (msg of chatMessages; track $index) {
              <div class="chat-message">
                <div class="chat-message-header">
                  <span class="chat-user">{{ msg.user }}</span>
                  <span class="chat-time">{{ msg.timestamp | date:'shortTime' }}</span>
                </div>
                <div class="chat-message-content">
                  <span class="chat-text">{{ msg.message }}</span>
                  <button 
                    class="translate-btn" 
                    (click)="translateMessage($index)"
                    [disabled]="msg.translating"
                    title="Translate to {{ getLanguageName(chat.targetLanguage) }}">
                    {{ msg.translating ? '...' : '🌐' }}
                  </button>
                </div>
                @if (msg.translatedText) {
                  <div class="chat-translation">
                    <span class="translation-label">{{ getLanguageName(chat.targetLanguage) }}:</span>
                    {{ msg.translatedText }}
                  </div>
                }
              </div>
            }
            @if (chatMessages.length === 0) {
              <div class="chat-empty">No messages yet. Start the conversation!</div>
            }
          </div>
          
          <div class="chat-input-row">
            <input 
              type="text" 
              [(ngModel)]="chat.message" 
              placeholder="Type a message..."
              (keyup.enter)="sendChatMessage()">
            <button class="btn btn-primary" (click)="sendChatMessage()">Send</button>
          </div>
        </section>

        <!-- Batch Processing Section -->
        <section class="card">
          <h2>⚡ Batch Processing</h2>
          <p class="description">Start a background job and track progress in real-time</p>
          
          <div class="form-group">
            <label>Number of Items (1-50)</label>
            <input type="number" [(ngModel)]="batch.itemCount" min="1" max="50" placeholder="10">
          </div>
          
          @if (currentBatch) {
            <div class="progress-container">
              <div class="progress-header">
                <span>Job: {{ currentBatch.jobId }}</span>
                <span>{{ currentBatch.progress }}%</span>
              </div>
              <div class="progress-bar">
                <div class="progress-fill" [style.width.%]="currentBatch.progress"></div>
              </div>
              <div class="progress-status">{{ currentBatch.status }}</div>
            </div>
          }
          
          <button 
            class="btn btn-primary" 
            (click)="startBatchJob()"
            [disabled]="currentBatch && currentBatch.progress < 100">
            {{ currentBatch && currentBatch.progress < 100 ? 'Processing...' : 'Start Batch Job' }}
          </button>
        </section>

        <!-- API Simulation Section -->
        <section class="card">
          <h2>🌐 API Simulation</h2>
          <p class="description">Test API calls with configurable delay and error simulation</p>
          
          <div class="form-group">
            <label>Delay (ms)</label>
            <input type="number" [(ngModel)]="api.delay" min="100" max="10000" placeholder="1000">
          </div>
          
          <div class="form-group checkbox-group">
            <label>
              <input type="checkbox" [(ngModel)]="api.shouldFail">
              Simulate failure
            </label>
          </div>
          
          <button 
            class="btn btn-primary" 
            (click)="simulateApiCall()"
            [disabled]="api.loading">
            {{ api.loading ? 'Loading...' : 'Make API Call' }}
          </button>
          
          @if (api.result) {
            <div class="api-result" [class.error]="!api.result.success">
              <pre>{{ api.result | json }}</pre>
            </div>
          }
        </section>

        <!-- Checkers Game Section -->
        <section class="card checkers-card">
          <h2>🎮 Real-Time Checkers</h2>
          <p class="description">Play checkers against another player in real-time using SignalR</p>
          
          <div class="checkers-preview">
            <div class="mini-board">
              @for (row of [0,1,2,3,4,5,6,7]; track row) {
                <div class="mini-row">
                  @for (col of [0,1,2,3,4,5,6,7]; track col) {
                    <div class="mini-cell" [class.dark]="(row + col) % 2 === 1">
                      @if ((row + col) % 2 === 1 && row < 3) {
                        <div class="mini-piece black"></div>
                      }
                      @if ((row + col) % 2 === 1 && row > 4) {
                        <div class="mini-piece red"></div>
                      }
                    </div>
                  }
                </div>
              }
            </div>
          </div>

          <div class="checkers-features">
            <div class="feature">✨ Real-time moves</div>
            <div class="feature">👥 2 Players</div>
            <div class="feature">🏆 Score tracking</div>
          </div>
          
          <button class="btn btn-primary btn-play" (click)="openCheckers()">
            🎮 Play Checkers
          </button>
        </section>

        <!-- Speech Translator Section -->
        <section class="card speech-card">
          <h2>🎤 Speech Translator</h2>
          <p class="description">Speak into your microphone and have it transcribed and translated in real-time</p>
          
          <div class="speech-preview">
            <div class="speech-icon">🎙️</div>
            <div class="sound-waves">
              <div class="wave"></div>
              <div class="wave"></div>
              <div class="wave"></div>
            </div>
          </div>

          <div class="speech-features">
            <div class="feature">🗣️ Voice recognition</div>
            <div class="feature">🌍 12+ Languages</div>
            <div class="feature">📡 Real-time sync</div>
          </div>
          
          <button class="btn btn-primary btn-translate" (click)="openSpeechTranslator()">
            🎤 Start Translating
          </button>
        </section>

        <!-- Collaborative Drawing Section -->
        <section class="card drawing-card">
          <h2>🎨 Collaborative Drawing</h2>
          <p class="description">Draw on a shared canvas that syncs across all connected users in real-time</p>
          
          <div class="drawing-preview">
            <div class="canvas-preview">
              <svg viewBox="0 0 100 60" class="preview-svg">
                <path d="M10 30 Q 30 10, 50 30 T 90 30" stroke="#6366f1" stroke-width="3" fill="none"/>
                <circle cx="25" cy="45" r="8" fill="#ef4444"/>
                <rect x="60" y="35" width="20" height="15" fill="#22c55e" rx="2"/>
              </svg>
            </div>
          </div>

          <div class="drawing-features">
            <div class="feature">🖌️ Multiple colors</div>
            <div class="feature">📏 Adjustable brush</div>
            <div class="feature">🔄 Instant sync</div>
          </div>
          
          <button class="btn btn-primary btn-draw" (click)="openDrawing()">
            🎨 Start Drawing
          </button>
        </section>
      </main>
    </div>
    }
  `,
  styles: [`
    .app-container {
      max-width: 1200px;
      margin: 0 auto;
      padding: 20px;
    }

    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 20px 0;
      margin-bottom: 20px;
      border-bottom: 1px solid var(--border);
    }

    .header h1 {
      font-size: 1.8rem;
      font-weight: 700;
      background: linear-gradient(135deg, #6366f1, #8b5cf6);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }

    .connection-status {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 16px;
      border-radius: 20px;
      font-size: 0.875rem;
      font-weight: 500;
    }

    .status-dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
    }

    .connection-status.connected {
      background: rgba(16, 185, 129, 0.1);
      color: #10b981;
    }
    .connection-status.connected .status-dot {
      background: #10b981;
      box-shadow: 0 0 8px #10b981;
    }

    .connection-status.disconnected {
      background: rgba(239, 68, 68, 0.1);
      color: #ef4444;
    }
    .connection-status.disconnected .status-dot {
      background: #ef4444;
    }

    .connection-status.reconnecting {
      background: rgba(245, 158, 11, 0.1);
      color: #f59e0b;
    }
    .connection-status.reconnecting .status-dot {
      background: #f59e0b;
      animation: pulse 1s infinite;
    }

    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.5; }
    }

    .toast-container {
      position: fixed;
      top: 20px;
      right: 20px;
      z-index: 1000;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .toast {
      display: flex;
      gap: 12px;
      padding: 16px;
      border-radius: 12px;
      background: var(--bg-card);
      backdrop-filter: blur(10px);
      border: 1px solid var(--border);
      min-width: 300px;
      max-width: 400px;
      cursor: pointer;
      animation: slideIn 0.3s ease;
    }

    @keyframes slideIn {
      from { transform: translateX(100%); opacity: 0; }
      to { transform: translateX(0); opacity: 1; }
    }

    .toast-icon { font-size: 1.5rem; }
    .toast-title { font-weight: 600; margin-bottom: 4px; }
    .toast-message { font-size: 0.875rem; color: var(--text-secondary); }

    .toast-success { border-left: 4px solid #10b981; }
    .toast-error { border-left: 4px solid #ef4444; }
    .toast-warning { border-left: 4px solid #f59e0b; }
    .toast-info { border-left: 4px solid #3b82f6; }

    .main-content {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(350px, 1fr));
      gap: 24px;
    }

    .card {
      background: var(--bg-card);
      backdrop-filter: blur(10px);
      border-radius: 16px;
      padding: 24px;
      border: 1px solid var(--border);
    }

    .card h2 {
      font-size: 1.25rem;
      margin-bottom: 8px;
    }

    .description {
      color: var(--text-secondary);
      font-size: 0.875rem;
      margin-bottom: 20px;
    }

    .form-row {
      display: flex;
      gap: 16px;
      margin-bottom: 0;
    }

    .form-row .form-group {
      flex: 1;
    }

    .form-group {
      margin-bottom: 16px;
    }

    .form-group label {
      display: block;
      font-size: 0.875rem;
      font-weight: 500;
      margin-bottom: 6px;
      color: var(--text-secondary);
    }

    input, select {
      width: 100%;
      padding: 12px 16px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--bg-input);
      color: var(--text-primary);
      font-size: 1rem;
      transition: border-color 0.2s;
    }

    input:focus, select:focus {
      outline: none;
      border-color: var(--primary);
    }

    .checkbox-group label {
      display: flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
    }

    .checkbox-group input[type="checkbox"] {
      width: auto;
    }

    .btn {
      padding: 12px 24px;
      border-radius: 8px;
      border: none;
      font-size: 1rem;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.2s;
    }

    .btn-primary {
      background: var(--primary);
      color: white;
    }

    .btn-primary:hover:not(:disabled) {
      background: var(--primary-hover);
      transform: translateY(-1px);
    }

    .btn:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    .chat-messages {
      height: 200px;
      overflow-y: auto;
      background: var(--bg-input);
      border-radius: 8px;
      padding: 12px;
      margin-bottom: 12px;
    }

    .chat-message {
      padding: 10px 0;
      border-bottom: 1px solid var(--border);
    }

    .chat-message:last-child {
      border-bottom: none;
    }

    .chat-message-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 4px;
    }

    .chat-user {
      font-weight: 600;
      color: var(--primary);
    }

    .chat-message-content {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .chat-text {
      color: var(--text-primary);
      flex: 1;
    }

    .chat-time {
      font-size: 0.75rem;
      color: var(--text-secondary);
    }

    .translate-btn {
      background: transparent;
      border: 1px solid var(--border);
      border-radius: 4px;
      padding: 2px 8px;
      cursor: pointer;
      font-size: 0.875rem;
      color: var(--text-secondary);
      transition: all 0.2s;
    }

    .translate-btn:hover:not(:disabled) {
      background: var(--primary);
      border-color: var(--primary);
      color: white;
    }

    .translate-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .chat-translation {
      margin-top: 8px;
      padding: 8px 12px;
      background: rgba(16, 185, 129, 0.15);
      border-left: 3px solid #10b981;
      border-radius: 0 6px 6px 0;
      font-size: 0.875rem;
      color: var(--text-secondary);
    }

    .translation-label {
      font-weight: 600;
      color: #10b981;
      margin-right: 6px;
    }

    .chat-empty {
      text-align: center;
      color: var(--text-secondary);
      padding: 40px 0;
    }

    .chat-input-row {
      display: flex;
      gap: 10px;
    }

    .chat-input-row input {
      flex: 1;
    }

    .progress-container {
      background: var(--bg-input);
      border-radius: 8px;
      padding: 16px;
      margin-bottom: 16px;
    }

    .progress-header {
      display: flex;
      justify-content: space-between;
      margin-bottom: 8px;
      font-size: 0.875rem;
    }

    .progress-bar {
      height: 8px;
      background: rgba(255, 255, 255, 0.1);
      border-radius: 4px;
      overflow: hidden;
    }

    .progress-fill {
      height: 100%;
      background: linear-gradient(90deg, var(--primary), #8b5cf6);
      border-radius: 4px;
      transition: width 0.3s ease;
    }

    .progress-status {
      margin-top: 8px;
      font-size: 0.875rem;
      color: var(--text-secondary);
    }

    .api-result {
      margin-top: 16px;
      padding: 12px;
      background: var(--bg-input);
      border-radius: 8px;
      overflow-x: auto;
    }

    .api-result.error {
      border: 1px solid #ef4444;
    }

    .api-result pre {
      margin: 0;
      font-size: 0.875rem;
      color: var(--text-secondary);
    }

    /* Checkers Card Styles */
    .checkers-card {
      display: flex;
      flex-direction: column;
    }

    .checkers-preview {
      display: flex;
      justify-content: center;
      margin-bottom: 20px;
    }

    .mini-board {
      display: flex;
      flex-direction: column;
      border: 2px solid #8b4513;
      border-radius: 4px;
    }

    .mini-row {
      display: flex;
    }

    .mini-cell {
      width: 24px;
      height: 24px;
      background: #f0d9b5;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .mini-cell.dark {
      background: #b58863;
    }

    .mini-piece {
      width: 16px;
      height: 16px;
      border-radius: 50%;
    }

    .mini-piece.red {
      background: linear-gradient(145deg, #ef4444, #dc2626);
    }

    .mini-piece.black {
      background: linear-gradient(145deg, #2d2d2d, #1a1a1a);
      border: 1px solid #444;
    }

    .checkers-features {
      display: flex;
      justify-content: center;
      gap: 16px;
      margin-bottom: 20px;
      flex-wrap: wrap;
    }

    .feature {
      background: var(--bg-input);
      padding: 6px 12px;
      border-radius: 20px;
      font-size: 0.8rem;
      color: var(--text-secondary);
    }

    .btn-play {
      width: 100%;
      padding: 16px;
      font-size: 1.1rem;
      background: linear-gradient(135deg, #6366f1, #8b5cf6);
    }

    .btn-play:hover {
      background: linear-gradient(135deg, #4f46e5, #7c3aed);
      transform: translateY(-2px);
      box-shadow: 0 4px 20px rgba(99, 102, 241, 0.4);
    }

    /* Speech Translator Styles */
    .speech-card {
      text-align: center;
    }

    .speech-preview {
      display: flex;
      justify-content: center;
      align-items: center;
      gap: 20px;
      padding: 30px;
      background: var(--bg-input);
      border-radius: 12px;
      margin-bottom: 20px;
    }

    .speech-icon {
      font-size: 3rem;
      animation: pulse-mic 2s infinite;
    }

    @keyframes pulse-mic {
      0%, 100% { transform: scale(1); }
      50% { transform: scale(1.1); }
    }

    .sound-waves {
      display: flex;
      align-items: center;
      gap: 4px;
      height: 40px;
    }

    .wave {
      width: 4px;
      height: 100%;
      background: linear-gradient(180deg, #6366f1, #8b5cf6);
      border-radius: 4px;
      animation: sound-wave 0.8s ease-in-out infinite;
    }

    .wave:nth-child(1) { animation-delay: 0s; height: 60%; }
    .wave:nth-child(2) { animation-delay: 0.2s; height: 100%; }
    .wave:nth-child(3) { animation-delay: 0.4s; height: 80%; }

    @keyframes sound-wave {
      0%, 100% { transform: scaleY(1); }
      50% { transform: scaleY(0.5); }
    }

    .speech-features {
      display: flex;
      justify-content: center;
      gap: 16px;
      margin-bottom: 20px;
      flex-wrap: wrap;
    }

    .btn-translate {
      width: 100%;
      padding: 16px;
      font-size: 1.1rem;
      background: linear-gradient(135deg, #10b981, #059669);
    }

    .btn-translate:hover {
      background: linear-gradient(135deg, #059669, #047857);
      transform: translateY(-2px);
      box-shadow: 0 4px 20px rgba(16, 185, 129, 0.4);
    }

    /* Drawing Card Styles */
    .drawing-card {
      text-align: center;
    }

    .drawing-preview {
      display: flex;
      justify-content: center;
      padding: 20px;
      background: var(--bg-input);
      border-radius: 12px;
      margin-bottom: 20px;
    }

    .canvas-preview {
      width: 200px;
      height: 120px;
      background: white;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
    }

    .preview-svg {
      width: 90%;
      height: 90%;
    }

    .drawing-features {
      display: flex;
      justify-content: center;
      gap: 16px;
      margin-bottom: 20px;
      flex-wrap: wrap;
    }

    .btn-draw {
      width: 100%;
      padding: 16px;
      font-size: 1.1rem;
      background: linear-gradient(135deg, #f59e0b, #d97706);
    }

    .btn-draw:hover {
      background: linear-gradient(135deg, #d97706, #b45309);
      transform: translateY(-2px);
      box-shadow: 0 4px 20px rgba(245, 158, 11, 0.4);
    }
  `]
})
export class AppComponent implements OnInit, OnDestroy {
  private subscriptions: Subscription[] = [];

  connectionClass = 'disconnected';
  connectionText = 'Disconnected';

  toasts: Array<{ id: number; type: string; title: string; message: string }> = [];
  private toastId = 0;

  notification = { type: 'info', title: '', message: '', target: 'all' };
  chat = { username: '', message: '', targetLanguage: 'en' };
  chatMessages: Array<ChatMessage & { translatedText?: string; translating?: boolean }> = [];
  
  chatLanguages = [
    { code: 'en', name: 'English' },
    { code: 'es', name: 'Spanish' },
    { code: 'fr', name: 'French' },
    { code: 'de', name: 'German' },
    { code: 'it', name: 'Italian' },
    { code: 'pt', name: 'Portuguese' },
    { code: 'zh', name: 'Chinese' },
    { code: 'ja', name: 'Japanese' },
    { code: 'ko', name: 'Korean' }
  ];
  batch = { itemCount: 10 };
  currentBatch: BatchProgress | null = null;
  api = { delay: 1000, shouldFail: false, loading: false, result: null as any };

  get isCheckersRoute(): boolean {
    return this.router.url === '/checkers' || this.router.url === '/speech-translator' || this.router.url === '/drawing';
  }

  constructor(
    private signalRService: SignalRService,
    private demoApiService: DemoApiService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.signalRService.startConnection();

    this.subscriptions.push(
      this.signalRService.connectionState$.subscribe(state => {
        switch (state) {
          case signalR.HubConnectionState.Connected:
            this.connectionClass = 'connected';
            this.connectionText = 'Connected';
            break;
          case signalR.HubConnectionState.Reconnecting:
            this.connectionClass = 'reconnecting';
            this.connectionText = 'Reconnecting...';
            break;
          default:
            this.connectionClass = 'disconnected';
            this.connectionText = 'Disconnected';
        }
      }),

      this.signalRService.notifications$.subscribe(notification => {
        this.showToast(notification.type, notification.title, notification.message);
      }),

      this.signalRService.messages$.subscribe(message => {
        this.chatMessages.push(message);
        if (this.chatMessages.length > 50) {
          this.chatMessages.shift();
        }
      }),

      this.signalRService.batchProgress$.subscribe(progress => {
        this.currentBatch = progress;
      }),

      this.signalRService.batchCompleted$.subscribe(completed => {
        this.showToast('success', 'Batch Complete', completed.message);
      })
    );
  }

  ngOnDestroy(): void {
    this.subscriptions.forEach(sub => sub.unsubscribe());
  }

  showToast(type: string, title: string, message: string): void {
    const id = ++this.toastId;
    this.toasts.push({ id, type, title, message });
    setTimeout(() => this.removeToast(id), 5000);
  }

  removeToast(id: number): void {
    this.toasts = this.toasts.filter(t => t.id !== id);
  }

  getToastIcon(type: string): string {
    const icons: Record<string, string> = {
      success: '✅',
      error: '❌',
      warning: '⚠️',
      info: 'ℹ️'
    };
    return icons[type] || 'ℹ️';
  }

  sendNotification(): void {
    if (!this.notification.message) return;
    this.demoApiService.sendNotification(
      this.notification.type,
      this.notification.title || 'Notification',
      this.notification.message,
      this.notification.target
    ).subscribe();
  }

  sendChatMessage(): void {
    if (!this.chat.username || !this.chat.message) return;
    this.signalRService.sendMessage(this.chat.username, this.chat.message);
    this.chat.message = '';
  }

  startBatchJob(): void {
    this.currentBatch = null;
    this.demoApiService.startBatchJob(this.batch.itemCount).subscribe();
  }

  simulateApiCall(): void {
    this.api.loading = true;
    this.api.result = null;
    this.demoApiService.simulateApiCall(this.api.delay, this.api.shouldFail).subscribe({
      next: (result) => {
        this.api.result = result;
        this.api.loading = false;
        this.showToast('success', 'API Success', `Request completed in ${this.api.delay}ms`);
      },
      error: (error) => {
        this.api.result = { success: false, error: error.error?.error || 'Request failed' };
        this.api.loading = false;
        this.showToast('error', 'API Error', error.error?.error || 'Request failed');
      }
    });
  }

  openCheckers(): void {
    this.router.navigate(['/checkers']);
  }

  openSpeechTranslator(): void {
    this.router.navigate(['/speech-translator']);
  }

  openDrawing(): void {
    this.router.navigate(['/drawing']);
  }

  getLanguageName(code: string): string {
    const lang = this.chatLanguages.find(l => l.code === code);
    return lang?.name || code;
  }

  async translateMessage(index: number): Promise<void> {
    const msg = this.chatMessages[index];
    if (!msg || msg.translating) return;

    msg.translating = true;
    msg.translatedText = '';

    try {
      const toCode = this.chat.targetLanguage;
      
      // MyMemory Translation API with auto-detect (use 'autodetect' as source)
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(msg.message)}&langpair=autodetect|${toCode}`;
      
      const response = await fetch(url);

      if (response.ok) {
        const data = await response.json();
        if (data.responseStatus === 200 && data.responseData?.translatedText) {
          msg.translatedText = data.responseData.translatedText;
        } else {
          msg.translatedText = '[Translation unavailable]';
        }
      } else {
        msg.translatedText = '[Translation failed]';
      }
    } catch (error) {
      console.error('Translation error:', error);
      msg.translatedText = '[Translation error]';
    } finally {
      msg.translating = false;
    }
  }
}
