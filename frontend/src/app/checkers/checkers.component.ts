import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { SignalRService } from '../services/signalr.service';
import * as signalR from '@microsoft/signalr';

interface Position {
  row: number;
  col: number;
}

interface Piece {
  player: 1 | 2;
  isKing: boolean;
}

interface GameState {
  board: (Piece | null)[][];
  currentTurn: 1 | 2;
  scores: { player1: number; player2: number };
  players: string[];
  gameStarted: boolean;
  winner: number | null;
}

interface Move {
  from: Position;
  to: Position;
  captured?: Position;
}

@Component({
  selector: 'app-checkers',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="checkers-container">
      <button class="back-btn" (click)="goBack()">← Back to Demo</button>
      
      <h1>🎮 Real-Time Checkers</h1>

      <!-- Connection Status -->
      <div class="connection-status" [class]="connectionClass">
        <span class="status-dot"></span>
        {{ connectionText }}
      </div>

      <!-- Waiting for players -->
      @if (!gameState.gameStarted) {
        <div class="waiting-screen">
          <div class="waiting-card">
            <div class="spinner"></div>
            <h2>Waiting for Players</h2>
            <p>Players joined: {{ gameState.players.length }} / 2</p>
            @if (playerNumber) {
              <p class="player-badge">You are Player {{ playerNumber }} 
                <span class="piece-preview" [class.player2]="playerNumber === 2"></span>
              </p>
            }
            @if (gameState.players.length === 1) {
              <p class="hint">Share this page with another player to start!</p>
            }
          </div>
        </div>
      }

      <!-- Game Board -->
      @if (gameState.gameStarted) {
        <div class="game-area">
          <!-- Score Board -->
          <div class="scoreboard">
            <div class="score player1-score" [class.active]="gameState.currentTurn === 1">
              <span class="piece-icon"></span>
              <span>Player 1</span>
              <span class="score-value">{{ gameState.scores.player1 }}</span>
              @if (playerNumber === 1) {
                <span class="you-badge">YOU</span>
              }
            </div>
            <div class="vs">VS</div>
            <div class="score player2-score" [class.active]="gameState.currentTurn === 2">
              <span class="piece-icon"></span>
              <span>Player 2</span>
              <span class="score-value">{{ gameState.scores.player2 }}</span>
              @if (playerNumber === 2) {
                <span class="you-badge">YOU</span>
              }
            </div>
          </div>

          <!-- Turn Indicator -->
          <div class="turn-indicator">
            @if (gameState.winner) {
              <span class="winner">🏆 Player {{ gameState.winner }} Wins!</span>
            } @else if (isMyTurn) {
              <span class="your-turn">Your Turn!</span>
            } @else {
              <span>Waiting for Player {{ gameState.currentTurn }}...</span>
            }
          </div>

          <!-- Board -->
          <div class="board">
            @for (row of gameState.board; track rowIdx; let rowIdx = $index) {
              <div class="board-row">
                @for (cell of row; track colIdx; let colIdx = $index) {
                  <div 
                    class="cell"
                    [class.dark]="(rowIdx + colIdx) % 2 === 1"
                    [class.light]="(rowIdx + colIdx) % 2 === 0"
                    [class.selected]="isSelected(rowIdx, colIdx)"
                    [class.valid-move]="isValidMoveTarget(rowIdx, colIdx)"
                    [class.highlight]="lastMove && (isLastMovePosition(rowIdx, colIdx))"
                    (click)="onCellClick(rowIdx, colIdx)">
                    @if (cell) {
                      <div 
                        class="piece"
                        [class.player1]="cell.player === 1"
                        [class.player2]="cell.player === 2"
                        [class.king]="cell.isKing">
                        @if (cell.isKing) {
                          <span class="crown">👑</span>
                        }
                      </div>
                    }
                  </div>
                }
              </div>
            }
          </div>

          <!-- Game Controls -->
          <div class="game-controls">
            @if (gameState.winner) {
              <button class="btn btn-primary" (click)="requestNewGame()">Play Again</button>
            }
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .checkers-container {
      max-width: 800px;
      margin: 0 auto;
      padding: 20px;
      text-align: center;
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
      font-size: 2rem;
      margin-bottom: 20px;
      background: linear-gradient(135deg, #6366f1, #8b5cf6);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }

    .connection-status {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 8px 16px;
      border-radius: 20px;
      font-size: 0.875rem;
      margin-bottom: 20px;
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

    .waiting-screen {
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 400px;
    }

    .waiting-card {
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 40px 60px;
    }

    .spinner {
      width: 50px;
      height: 50px;
      border: 4px solid var(--border);
      border-top-color: var(--primary);
      border-radius: 50%;
      margin: 0 auto 20px;
      animation: spin 1s linear infinite;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    .player-badge {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      font-weight: 600;
      color: var(--primary);
    }

    .piece-preview {
      width: 24px;
      height: 24px;
      border-radius: 50%;
      background: linear-gradient(145deg, #ef4444, #dc2626);
      box-shadow: inset 0 2px 4px rgba(255,255,255,0.3);
    }

    .piece-preview.player2 {
      background: linear-gradient(145deg, #1e1e1e, #0a0a0a);
    }

    .hint {
      color: var(--text-secondary);
      font-size: 0.875rem;
      margin-top: 10px;
    }

    .game-area {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 20px;
    }

    .scoreboard {
      display: flex;
      align-items: center;
      gap: 30px;
      background: var(--bg-card);
      padding: 16px 32px;
      border-radius: 12px;
      border: 1px solid var(--border);
    }

    .score {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 16px;
      border-radius: 8px;
      transition: all 0.3s;
    }

    .score.active {
      background: rgba(99, 102, 241, 0.2);
      box-shadow: 0 0 20px rgba(99, 102, 241, 0.3);
    }

    .piece-icon {
      width: 20px;
      height: 20px;
      border-radius: 50%;
    }

    .player1-score .piece-icon {
      background: linear-gradient(145deg, #ef4444, #dc2626);
    }

    .player2-score .piece-icon {
      background: linear-gradient(145deg, #1e1e1e, #0a0a0a);
      border: 2px solid #444;
    }

    .score-value {
      font-size: 1.5rem;
      font-weight: 700;
      color: var(--text-primary);
    }

    .you-badge {
      background: var(--primary);
      color: white;
      padding: 2px 8px;
      border-radius: 4px;
      font-size: 0.75rem;
      font-weight: 600;
    }

    .vs {
      font-weight: 700;
      color: var(--text-secondary);
    }

    .turn-indicator {
      font-size: 1.25rem;
      font-weight: 500;
      padding: 10px 20px;
      border-radius: 8px;
      background: var(--bg-input);
    }

    .your-turn {
      color: #10b981;
      animation: pulse 1s infinite;
    }

    .winner {
      color: #f59e0b;
      font-size: 1.5rem;
    }

    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.7; }
    }

    .board {
      display: flex;
      flex-direction: column;
      border: 4px solid #8b4513;
      border-radius: 8px;
      box-shadow: 0 10px 40px rgba(0, 0, 0, 0.5);
    }

    .board-row {
      display: flex;
    }

    .cell {
      width: 60px;
      height: 60px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      position: relative;
      transition: all 0.2s;
    }

    .cell.light {
      background: #f0d9b5;
    }

    .cell.dark {
      background: #b58863;
    }

    .cell.selected {
      box-shadow: inset 0 0 0 3px #6366f1;
    }

    .cell.valid-move::after {
      content: '';
      width: 20px;
      height: 20px;
      background: rgba(99, 102, 241, 0.5);
      border-radius: 50%;
      position: absolute;
    }

    .cell.highlight {
      background: rgba(99, 102, 241, 0.3) !important;
    }

    .piece {
      width: 46px;
      height: 46px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: transform 0.2s;
      cursor: pointer;
    }

    .piece:hover {
      transform: scale(1.05);
    }

    .piece.player1 {
      background: linear-gradient(145deg, #ef4444, #dc2626);
      box-shadow: 
        inset 0 2px 4px rgba(255, 255, 255, 0.3),
        0 4px 8px rgba(0, 0, 0, 0.3);
    }

    .piece.player2 {
      background: linear-gradient(145deg, #2d2d2d, #1a1a1a);
      box-shadow: 
        inset 0 2px 4px rgba(255, 255, 255, 0.1),
        0 4px 8px rgba(0, 0, 0, 0.3);
      border: 2px solid #444;
    }

    .piece.king {
      box-shadow: 
        inset 0 2px 4px rgba(255, 255, 255, 0.3),
        0 0 15px rgba(245, 158, 11, 0.5),
        0 4px 8px rgba(0, 0, 0, 0.3);
    }

    .crown {
      font-size: 1.25rem;
    }

    .game-controls {
      margin-top: 10px;
    }

    .btn {
      padding: 12px 32px;
      border-radius: 8px;
      border: none;
      font-size: 1rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s;
    }

    .btn-primary {
      background: var(--primary);
      color: white;
    }

    .btn-primary:hover {
      background: var(--primary-hover);
      transform: translateY(-2px);
    }
  `]
})
export class CheckersComponent implements OnInit, OnDestroy {
  private subscriptions: Subscription[] = [];
  
  connectionClass = 'disconnected';
  connectionText = 'Disconnected';
  
  playerNumber: 1 | 2 | null = null;
  selectedPiece: Position | null = null;
  validMoves: Move[] = [];
  lastMove: Move | null = null;

  gameState: GameState = {
    board: this.createInitialBoard(),
    currentTurn: 1,
    scores: { player1: 0, player2: 0 },
    players: [],
    gameStarted: false,
    winner: null
  };

  get isMyTurn(): boolean {
    return this.playerNumber === this.gameState.currentTurn;
  }

  constructor(
    private signalRService: SignalRService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.signalRService.startConnection().then(() => {
      this.joinGame();
    });

    this.subscriptions.push(
      this.signalRService.connectionState$.subscribe(state => {
        switch (state) {
          case signalR.HubConnectionState.Connected:
            this.connectionClass = 'connected';
            this.connectionText = 'Connected';
            break;
          default:
            this.connectionClass = 'disconnected';
            this.connectionText = 'Disconnected';
        }
      }),

      this.signalRService.gameState$.subscribe(state => {
        if (state) {
          this.gameState = state;
        }
      }),

      this.signalRService.playerAssigned$.subscribe(playerNum => {
        this.playerNumber = playerNum as 1 | 2;
      }),

      this.signalRService.moveMade$.subscribe(move => {
        this.lastMove = move;
        this.selectedPiece = null;
        this.validMoves = [];
      })
    );
  }

  ngOnDestroy(): void {
    this.subscriptions.forEach(sub => sub.unsubscribe());
    this.signalRService.leaveGame();
  }

  goBack(): void {
    this.router.navigate(['/']);
  }

  joinGame(): void {
    this.signalRService.joinGame();
  }

  createInitialBoard(): (Piece | null)[][] {
    const board: (Piece | null)[][] = [];
    for (let row = 0; row < 8; row++) {
      board[row] = [];
      for (let col = 0; col < 8; col++) {
        if ((row + col) % 2 === 1) {
          if (row < 3) {
            board[row][col] = { player: 2, isKing: false };
          } else if (row > 4) {
            board[row][col] = { player: 1, isKing: false };
          } else {
            board[row][col] = null;
          }
        } else {
          board[row][col] = null;
        }
      }
    }
    return board;
  }

  onCellClick(row: number, col: number): void {
    if (!this.isMyTurn || this.gameState.winner) return;

    const piece = this.gameState.board[row][col];

    // If clicking on own piece, select it
    if (piece && piece.player === this.playerNumber) {
      this.selectedPiece = { row, col };
      this.validMoves = this.calculateValidMoves(row, col);
      return;
    }

    // If a piece is selected and clicking on valid move target
    if (this.selectedPiece && this.isValidMoveTarget(row, col)) {
      const move = this.validMoves.find(m => m.to.row === row && m.to.col === col);
      if (move) {
        this.signalRService.makeMove(move);
      }
    }
  }

  calculateValidMoves(row: number, col: number): Move[] {
    const moves: Move[] = [];
    const piece = this.gameState.board[row][col];
    if (!piece) return moves;

    const directions = piece.isKing 
      ? [[-1, -1], [-1, 1], [1, -1], [1, 1]]
      : piece.player === 1 
        ? [[-1, -1], [-1, 1]]  // Player 1 moves up
        : [[1, -1], [1, 1]];   // Player 2 moves down

    for (const [dr, dc] of directions) {
      const newRow = row + dr;
      const newCol = col + dc;

      // Simple move
      if (this.isValidPosition(newRow, newCol) && !this.gameState.board[newRow][newCol]) {
        moves.push({ from: { row, col }, to: { row: newRow, col: newCol } });
      }

      // Jump move
      const jumpRow = row + dr * 2;
      const jumpCol = col + dc * 2;
      if (this.isValidPosition(jumpRow, jumpCol) && !this.gameState.board[jumpRow][jumpCol]) {
        const middlePiece = this.gameState.board[newRow]?.[newCol];
        if (middlePiece && middlePiece.player !== piece.player) {
          moves.push({ 
            from: { row, col }, 
            to: { row: jumpRow, col: jumpCol },
            captured: { row: newRow, col: newCol }
          });
        }
      }
    }

    return moves;
  }

  isValidPosition(row: number, col: number): boolean {
    return row >= 0 && row < 8 && col >= 0 && col < 8;
  }

  isSelected(row: number, col: number): boolean {
    return this.selectedPiece?.row === row && this.selectedPiece?.col === col;
  }

  isValidMoveTarget(row: number, col: number): boolean {
    return this.validMoves.some(m => m.to.row === row && m.to.col === col);
  }

  isLastMovePosition(row: number, col: number): boolean {
    if (!this.lastMove) return false;
    return (this.lastMove.from.row === row && this.lastMove.from.col === col) ||
           (this.lastMove.to.row === row && this.lastMove.to.col === col);
  }

  requestNewGame(): void {
    this.signalRService.requestNewGame();
    this.lastMove = null;
    this.selectedPiece = null;
    this.validMoves = [];
  }
}
