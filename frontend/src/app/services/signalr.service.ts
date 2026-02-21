import { Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject, Subject } from 'rxjs';
import * as signalR from '@microsoft/signalr';
import { environment } from '../../environments/environment';

export interface Notification {
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message: string;
}

export interface ChatMessage {
  user: string;
  message: string;
  timestamp: Date;
}

export interface BatchProgress {
  jobId: string;
  currentItem: number;
  totalItems: number;
  progress: number;
  status: string;
}

export interface BatchCompleted {
  jobId: string;
  totalItems: number;
  message: string;
}

export interface GameState {
  board: any[][];
  currentTurn: 1 | 2;
  scores: { player1: number; player2: number };
  players: string[];
  gameStarted: boolean;
  winner: number | null;
}

export interface GameMove {
  from: { row: number; col: number };
  to: { row: number; col: number };
  captured?: { row: number; col: number };
}

export interface SpeechMessage {
  user: string;
  text: string;
  sourceLanguage: string;
  timestamp: Date;
}

@Injectable({
  providedIn: 'root'
})
export class SignalRService implements OnDestroy {
  private hubConnection: signalR.HubConnection | null = null;
  private readonly hubUrl = environment.hubUrl;

  private connectionState = new BehaviorSubject<signalR.HubConnectionState>(
    signalR.HubConnectionState.Disconnected
  );
  private notifications = new Subject<Notification>();
  private messages = new Subject<ChatMessage>();
  private batchProgress = new Subject<BatchProgress>();
  private batchCompleted = new Subject<BatchCompleted>();
  private gameState = new Subject<GameState>();
  private playerAssigned = new Subject<number>();
  private moveMade = new Subject<GameMove>();
  private speechMessage = new Subject<SpeechMessage>();
  private drawingPoint = new Subject<any>();
  private canvasCleared = new Subject<boolean>();
  private drawingUsers = new BehaviorSubject<number>(1);

  connectionState$ = this.connectionState.asObservable();
  notifications$ = this.notifications.asObservable();
  messages$ = this.messages.asObservable();
  batchProgress$ = this.batchProgress.asObservable();
  batchCompleted$ = this.batchCompleted.asObservable();
  gameState$ = this.gameState.asObservable();
  playerAssigned$ = this.playerAssigned.asObservable();
  moveMade$ = this.moveMade.asObservable();
  speechMessage$ = this.speechMessage.asObservable();
  drawingPoint$ = this.drawingPoint.asObservable();
  canvasCleared$ = this.canvasCleared.asObservable();
  drawingUsers$ = this.drawingUsers.asObservable();

  getConnectionId(): string | null {
    return this.hubConnection?.connectionId ?? null;
  }

  async startConnection(): Promise<void> {
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      return;
    }

    if (this.hubConnection) {
      this.hubConnection = null;
    }

    this.hubConnection = new signalR.HubConnectionBuilder()
      .withUrl(this.hubUrl)
      .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
      .configureLogging(signalR.LogLevel.Information)
      .build();

    this.setupEventHandlers();
    this.setupConnectionStateHandlers();

    try {
      await this.hubConnection.start();
      console.log('SignalR Connected');
      this.connectionState.next(signalR.HubConnectionState.Connected);
    } catch (err) {
      console.error('SignalR Connection Error:', err);
      this.connectionState.next(signalR.HubConnectionState.Disconnected);
    }
  }

  private setupEventHandlers(): void {
    if (!this.hubConnection) return;

    this.hubConnection.on('ReceiveNotification', (data: Notification) => {
      this.notifications.next(data);
    });

    this.hubConnection.on('ReceiveMessage', (data: ChatMessage) => {
      this.messages.next({
        ...data,
        timestamp: new Date(data.timestamp)
      });
    });

    this.hubConnection.on('BatchProgress', (data: BatchProgress) => {
      this.batchProgress.next(data);
    });

    this.hubConnection.on('BatchCompleted', (data: BatchCompleted) => {
      this.batchCompleted.next(data);
    });

    // Game events
    this.hubConnection.on('GameState', (data: GameState) => {
      this.gameState.next(data);
    });

    this.hubConnection.on('PlayerAssigned', (playerNumber: number) => {
      this.playerAssigned.next(playerNumber);
    });

    this.hubConnection.on('MoveMade', (move: GameMove) => {
      this.moveMade.next(move);
    });

    // Speech translation events
    this.hubConnection.on('ReceiveSpeechMessage', (data: SpeechMessage) => {
      this.speechMessage.next({
        ...data,
        timestamp: new Date(data.timestamp)
      });
    });

    // Drawing events
    this.hubConnection.on('ReceiveDrawingPoint', (point: any) => {
      this.drawingPoint.next(point);
    });

    this.hubConnection.on('CanvasCleared', () => {
      this.canvasCleared.next(true);
    });

    this.hubConnection.on('DrawingUsersCount', (count: number) => {
      this.drawingUsers.next(count);
    });
  }

  private setupConnectionStateHandlers(): void {
    if (!this.hubConnection) return;

    this.hubConnection.onreconnecting(() => {
      console.log('SignalR Reconnecting...');
      this.connectionState.next(signalR.HubConnectionState.Reconnecting);
    });

    this.hubConnection.onreconnected(() => {
      console.log('SignalR Reconnected');
      this.connectionState.next(signalR.HubConnectionState.Connected);
    });

    this.hubConnection.onclose(() => {
      console.log('SignalR Disconnected');
      this.connectionState.next(signalR.HubConnectionState.Disconnected);
    });
  }

  async sendMessage(user: string, message: string): Promise<void> {
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      await this.hubConnection.invoke('SendMessage', user, message);
    }
  }

  async joinGroup(groupName: string): Promise<void> {
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      await this.hubConnection.invoke('JoinGroup', groupName);
    }
  }

  // Game methods
  async joinGame(): Promise<void> {
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      await this.hubConnection.invoke('JoinGame');
    }
  }

  async leaveGame(): Promise<void> {
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      await this.hubConnection.invoke('LeaveGame');
    }
  }

  async makeMove(move: GameMove): Promise<void> {
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      await this.hubConnection.invoke('MakeMove', move);
    }
  }

  async requestNewGame(): Promise<void> {
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      await this.hubConnection.invoke('RequestNewGame');
    }
  }

  // Speech translation methods
  async joinSpeechRoom(): Promise<void> {
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      await this.hubConnection.invoke('JoinSpeechRoom');
    }
  }

  async leaveSpeechRoom(): Promise<void> {
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      await this.hubConnection.invoke('LeaveSpeechRoom');
    }
  }

  async sendSpeechMessage(user: string, text: string, sourceLanguage: string): Promise<void> {
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      await this.hubConnection.invoke('SendSpeechMessage', user, text, sourceLanguage);
    }
  }

  // Drawing methods
  async joinDrawingRoom(): Promise<void> {
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      await this.hubConnection.invoke('JoinDrawingRoom');
    }
  }

  async leaveDrawingRoom(): Promise<void> {
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      await this.hubConnection.invoke('LeaveDrawingRoom');
    }
  }

  async sendDrawingPoint(point: any): Promise<void> {
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      await this.hubConnection.invoke('SendDrawingPoint', point);
    }
  }

  async clearCanvas(): Promise<void> {
    if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
      await this.hubConnection.invoke('ClearCanvas');
    }
  }

  async stopConnection(): Promise<void> {
    if (this.hubConnection) {
      await this.hubConnection.stop();
      this.hubConnection = null;
    }
  }

  ngOnDestroy(): void {
    this.stopConnection();
  }
}
