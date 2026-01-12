import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { SignalRService } from '../services/signalr.service';
import * as signalR from '@microsoft/signalr';

interface TranscriptMessage {
  user: string;
  originalText: string;
  translatedText: string;
  sourceLanguage: string;
  targetLanguage: string;
  timestamp: Date;
}

@Component({
  selector: 'app-speech-translator',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="translator-container">
      <button class="back-btn" (click)="goBack()">← Back to Demo</button>
      
      <h1>🎤 Real-Time Speech Translator</h1>

      <!-- Connection Status -->
      <div class="connection-status" [class]="connectionClass">
        <span class="status-dot"></span>
        {{ connectionText }}
      </div>

      <div class="translator-content">
        <!-- Settings Panel -->
        <div class="settings-panel">
          <div class="setting-group">
            <label>Your Name</label>
            <input type="text" [(ngModel)]="userName" placeholder="Enter your name">
          </div>
          
          <div class="setting-group">
            <label>Speak In</label>
            <select [(ngModel)]="sourceLanguage">
              @for (lang of languages; track lang.code) {
                <option [value]="lang.code">{{ lang.name }}</option>
              }
            </select>
          </div>
          
          <div class="setting-group">
            <label>Translate To</label>
            <select [(ngModel)]="targetLanguage">
              @for (lang of languages; track lang.code) {
                <option [value]="lang.code">{{ lang.name }}</option>
              }
            </select>
          </div>
        </div>

        <!-- Microphone Control -->
        <div class="mic-section">
          <button 
            class="mic-btn" 
            [class.recording]="isRecording"
            [class.disabled]="!speechSupported"
            (click)="toggleRecording()"
            [disabled]="!speechSupported || !userName">
            <span class="mic-icon">{{ isRecording ? '🔴' : '🎤' }}</span>
            <span class="mic-text">{{ isRecording ? 'Stop Recording' : 'Start Recording' }}</span>
          </button>
          
          @if (!speechSupported) {
            <p class="warning">⚠️ Speech recognition is not supported in this browser. Please use Chrome or Edge.</p>
          }
          
          @if (micError) {
            <p class="error">⚠️ {{ micError }}</p>
          }
          
          @if (!userName && !micError) {
            <p class="hint">Enter your name to start recording</p>
          }
        </div>

        <!-- Live Transcript -->
        @if (currentTranscript) {
          <div class="live-transcript">
            <div class="live-label">🔴 Live</div>
            <p>{{ currentTranscript }}</p>
          </div>
        }

        <!-- Transcript History -->
        <div class="transcript-history">
          <h3>💬 Conversation</h3>
          
          <div class="messages-container">
            @for (msg of transcriptHistory; track msg.timestamp) {
              <div class="message" [class.own]="msg.user === userName">
                <div class="message-header">
                  <span class="message-user">{{ msg.user }}</span>
                  <span class="message-time">{{ msg.timestamp | date:'shortTime' }}</span>
                </div>
                <div class="message-original">
                  <span class="lang-badge">{{ getLanguageName(msg.sourceLanguage) }}</span>
                  {{ msg.originalText }}
                </div>
                @if (msg.translatedText && msg.sourceLanguage !== msg.targetLanguage) {
                  <div class="message-translated">
                    <span class="lang-badge translated">{{ getLanguageName(msg.targetLanguage) }}</span>
                    {{ msg.translatedText }}
                  </div>
                }
              </div>
            }
            
            @if (transcriptHistory.length === 0) {
              <div class="empty-state">
                <p>No messages yet. Start speaking to begin the conversation!</p>
              </div>
            }
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .translator-container {
      max-width: 900px;
      margin: 0 auto;
      padding: 20px;
    }

    .back-btn {
      position: absolute;
      top: 20px;
      left: 20px;
      background: var(--bg-card);
      border: 1px solid var(--border);
      color: var(--text-primary);
      padding: 10px 20px;
      border-radius: 8px;
      cursor: pointer;
      transition: all 0.2s;
    }

    .back-btn:hover {
      background: var(--primary);
    }

    h1 {
      text-align: center;
      font-size: 2rem;
      margin-bottom: 20px;
      background: linear-gradient(135deg, #6366f1, #8b5cf6);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }

    .connection-status {
      display: flex;
      justify-content: center;
      align-items: center;
      gap: 8px;
      padding: 8px 16px;
      border-radius: 20px;
      font-size: 0.875rem;
      width: fit-content;
      margin: 0 auto 20px;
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
    }

    .connection-status.disconnected {
      background: rgba(239, 68, 68, 0.1);
      color: #ef4444;
    }
    .connection-status.disconnected .status-dot {
      background: #ef4444;
    }

    .translator-content {
      display: flex;
      flex-direction: column;
      gap: 24px;
    }

    .settings-panel {
      display: flex;
      gap: 20px;
      flex-wrap: wrap;
      justify-content: center;
      background: var(--bg-card);
      padding: 20px;
      border-radius: 12px;
      border: 1px solid var(--border);
    }

    .setting-group {
      display: flex;
      flex-direction: column;
      gap: 6px;
      min-width: 180px;
    }

    .setting-group label {
      font-size: 0.875rem;
      color: var(--text-secondary);
      font-weight: 500;
    }

    input, select {
      padding: 10px 14px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--bg-input);
      color: var(--text-primary);
      font-size: 1rem;
    }

    input:focus, select:focus {
      outline: none;
      border-color: var(--primary);
    }

    .mic-section {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
    }

    .mic-btn {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 16px 32px;
      border-radius: 50px;
      border: none;
      background: linear-gradient(135deg, #6366f1, #8b5cf6);
      color: white;
      font-size: 1.1rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.3s;
    }

    .mic-btn:hover:not(:disabled) {
      transform: scale(1.05);
      box-shadow: 0 4px 20px rgba(99, 102, 241, 0.4);
    }

    .mic-btn.recording {
      background: linear-gradient(135deg, #ef4444, #dc2626);
      animation: pulse-recording 1.5s infinite;
    }

    .mic-btn.disabled, .mic-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    @keyframes pulse-recording {
      0%, 100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.4); }
      50% { box-shadow: 0 0 0 15px rgba(239, 68, 68, 0); }
    }

    .mic-icon {
      font-size: 1.5rem;
    }

    .warning {
      color: #f59e0b;
      font-size: 0.875rem;
    }

    .error {
      color: #ef4444;
      font-size: 0.875rem;
      background: rgba(239, 68, 68, 0.1);
      padding: 10px 16px;
      border-radius: 8px;
      max-width: 400px;
      text-align: center;
    }

    .hint {
      color: var(--text-secondary);
      font-size: 0.875rem;
    }

    .live-transcript {
      background: rgba(239, 68, 68, 0.1);
      border: 1px solid rgba(239, 68, 68, 0.3);
      border-radius: 12px;
      padding: 16px 20px;
      position: relative;
    }

    .live-label {
      position: absolute;
      top: -10px;
      left: 16px;
      background: #ef4444;
      color: white;
      padding: 2px 10px;
      border-radius: 10px;
      font-size: 0.75rem;
      font-weight: 600;
    }

    .live-transcript p {
      margin: 0;
      color: var(--text-primary);
      font-size: 1.1rem;
    }

    .transcript-history {
      background: var(--bg-card);
      border-radius: 12px;
      border: 1px solid var(--border);
      overflow: hidden;
    }

    .transcript-history h3 {
      padding: 16px 20px;
      margin: 0;
      border-bottom: 1px solid var(--border);
      font-size: 1rem;
    }

    .messages-container {
      height: 400px;
      overflow-y: auto;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .message {
      background: var(--bg-input);
      border-radius: 12px;
      padding: 12px 16px;
      max-width: 80%;
    }

    .message.own {
      align-self: flex-end;
      background: rgba(99, 102, 241, 0.2);
    }

    .message-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
    }

    .message-user {
      font-weight: 600;
      color: var(--primary);
    }

    .message-time {
      font-size: 0.75rem;
      color: var(--text-secondary);
    }

    .message-original {
      color: var(--text-primary);
      margin-bottom: 8px;
    }

    .message-translated {
      color: var(--text-secondary);
      font-style: italic;
      padding-top: 8px;
      border-top: 1px solid var(--border);
    }

    .lang-badge {
      display: inline-block;
      background: var(--bg-card);
      padding: 2px 8px;
      border-radius: 4px;
      font-size: 0.7rem;
      font-weight: 600;
      margin-right: 8px;
      text-transform: uppercase;
    }

    .lang-badge.translated {
      background: rgba(16, 185, 129, 0.2);
      color: #10b981;
    }

    .empty-state {
      text-align: center;
      padding: 60px 20px;
      color: var(--text-secondary);
    }
  `]
})
export class SpeechTranslatorComponent implements OnInit, OnDestroy {
  private subscriptions: Subscription[] = [];
  private recognition: any = null;

  connectionClass = 'disconnected';
  connectionText = 'Disconnected';

  userName = '';
  sourceLanguage = 'en-US';
  targetLanguage = 'es';
  
  isRecording = false;
  speechSupported = false;
  currentTranscript = '';
  transcriptHistory: TranscriptMessage[] = [];
  micError = '';

  languages = [
    { code: 'en-US', name: 'English' },
    { code: 'es', name: 'Spanish' },
    { code: 'fr', name: 'French' },
    { code: 'de', name: 'German' },
    { code: 'it', name: 'Italian' },
    { code: 'pt', name: 'Portuguese' },
    { code: 'zh-CN', name: 'Chinese' },
    { code: 'ja', name: 'Japanese' },
    { code: 'ko', name: 'Korean' },
    { code: 'ru', name: 'Russian' },
    { code: 'ar', name: 'Arabic' },
    { code: 'hi', name: 'Hindi' }
  ];

  constructor(
    private signalRService: SignalRService,
    private router: Router
  ) {
    // Check for speech recognition support
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    this.speechSupported = !!SpeechRecognition;
    
    if (this.speechSupported) {
      this.recognition = new SpeechRecognition();
      this.recognition.continuous = true;
      this.recognition.interimResults = true;
    }
  }

  ngOnInit(): void {
    this.signalRService.startConnection().then(() => {
      this.signalRService.joinSpeechRoom();
    });

    this.subscriptions.push(
      this.signalRService.connectionState$.subscribe(state => {
        if (state === signalR.HubConnectionState.Connected) {
          this.connectionClass = 'connected';
          this.connectionText = 'Connected';
        } else {
          this.connectionClass = 'disconnected';
          this.connectionText = 'Disconnected';
        }
      }),

      this.signalRService.speechMessage$.subscribe(msg => {
        if (msg) {
          // Translate if needed
          this.translateAndAddMessage(msg);
        }
      })
    );

    if (this.recognition) {
      this.setupRecognition();
    }
  }

  ngOnDestroy(): void {
    this.subscriptions.forEach(sub => sub.unsubscribe());
    this.stopRecording();
    this.signalRService.leaveSpeechRoom();
  }

  goBack(): void {
    this.router.navigate(['/']);
  }

  setupRecognition(): void {
    this.recognition.onresult = (event: any) => {
      let interimTranscript = '';
      let finalTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript;
        } else {
          interimTranscript += transcript;
        }
      }

      this.currentTranscript = interimTranscript;

      if (finalTranscript) {
        this.sendSpeechMessage(finalTranscript.trim());
        this.currentTranscript = '';
      }
    };

    this.recognition.onerror = (event: any) => {
      console.error('Speech recognition error:', event.error);
      
      switch (event.error) {
        case 'no-speech':
          // Restart recognition if no speech detected
          if (this.isRecording) {
            setTimeout(() => {
              if (this.isRecording) {
                try {
                  this.recognition.start();
                } catch (e) {
                  // Already started, ignore
                }
              }
            }, 100);
          }
          break;
        case 'not-allowed':
        case 'service-not-allowed':
          this.isRecording = false;
          this.micError = 'Microphone access denied. Please allow microphone access in your browser settings.';
          break;
        case 'audio-capture':
          this.isRecording = false;
          this.micError = 'No microphone found or microphone is in use by another application.';
          break;
        case 'network':
          this.isRecording = false;
          this.micError = 'Network error occurred. Please check your connection.';
          break;
        case 'aborted':
          // User aborted, just stop
          this.isRecording = false;
          break;
        default:
          if (this.isRecording) {
            setTimeout(() => {
              if (this.isRecording) {
                try {
                  this.recognition.start();
                } catch (e) {
                  // Already started, ignore
                }
              }
            }, 100);
          }
      }
    };

    this.recognition.onend = () => {
      if (this.isRecording) {
        // Restart if still recording
        this.recognition.start();
      }
    };
  }

  toggleRecording(): void {
    if (this.isRecording) {
      this.stopRecording();
    } else {
      this.startRecording();
    }
  }

  startRecording(): void {
    if (!this.recognition || !this.userName) return;
    
    this.micError = ''; // Clear any previous error
    this.recognition.lang = this.sourceLanguage;
    
    try {
      this.recognition.start();
      this.isRecording = true;
    } catch (e: any) {
      if (e.name === 'InvalidStateError') {
        // Already started, stop and restart
        this.recognition.stop();
        setTimeout(() => {
          this.recognition.start();
          this.isRecording = true;
        }, 100);
      } else {
        this.micError = 'Failed to start recording. Please try again.';
      }
    }
  }

  stopRecording(): void {
    if (!this.recognition) return;
    
    this.recognition.stop();
    this.isRecording = false;
    this.currentTranscript = '';
  }

  sendSpeechMessage(text: string): void {
    if (!text.trim()) return;
    
    this.signalRService.sendSpeechMessage(
      this.userName,
      text,
      this.sourceLanguage
    );
  }

  async translateAndAddMessage(msg: any): Promise<void> {
    const message: TranscriptMessage = {
      user: msg.user,
      originalText: msg.text,
      translatedText: '',
      sourceLanguage: msg.sourceLanguage,
      targetLanguage: this.targetLanguage,
      timestamp: new Date(msg.timestamp)
    };

    // Simple translation using a mapping (in production, use a real translation API)
    if (msg.sourceLanguage !== this.targetLanguage) {
      message.translatedText = await this.translateText(msg.text, msg.sourceLanguage, this.targetLanguage);
    }

    this.transcriptHistory.push(message);
    
    // Keep only last 50 messages
    if (this.transcriptHistory.length > 50) {
      this.transcriptHistory.shift();
    }
  }

  async translateText(text: string, from: string, to: string): Promise<string> {
    // Using MyMemory Translation API (free, no API key required)
    try {
      const fromCode = from.split('-')[0];
      const toCode = to.split('-')[0];
      
      // MyMemory API - free translation service
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${fromCode}|${toCode}`;
      
      const response = await fetch(url);

      if (response.ok) {
        const data = await response.json();
        if (data.responseStatus === 200 && data.responseData?.translatedText) {
          return data.responseData.translatedText;
        }
      }
    } catch (error) {
      console.log('Translation API error:', error);
    }
    
    // Fallback: return original with note
    return `[Translation unavailable] ${text}`;
  }

  getLanguageName(code: string): string {
    const lang = this.languages.find(l => l.code === code || l.code.startsWith(code.split('-')[0]));
    return lang?.name || code;
  }
}
