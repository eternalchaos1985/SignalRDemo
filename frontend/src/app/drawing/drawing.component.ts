import { Component, OnInit, OnDestroy, ViewChild, ElementRef, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { SignalRService } from '../services/signalr.service';
import * as signalR from '@microsoft/signalr';

interface DrawPoint {
  x: number;
  y: number;
  color: string;
  size: number;
  type: 'start' | 'draw' | 'end';
}

@Component({
  selector: 'app-drawing',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="drawing-container">
      <button class="back-btn" (click)="goBack()">← Back to Demo</button>
      
      <h1>🎨 Collaborative Drawing</h1>

      <!-- Connection Status -->
      <div class="connection-status" [class]="connectionClass">
        <span class="status-dot"></span>
        {{ connectionText }}
      </div>

      <div class="drawing-content">
        <!-- Toolbar -->
        <div class="toolbar">
          <div class="tool-group">
            <label>Color</label>
            <div class="color-picker">
              @for (c of colors; track c) {
                <button 
                  class="color-btn" 
                  [style.background]="c"
                  [class.selected]="color === c"
                  (click)="color = c">
                </button>
              }
              <input type="color" [(ngModel)]="color" class="custom-color">
            </div>
          </div>

          <div class="tool-group">
            <label>Brush Size: {{ brushSize }}px</label>
            <input type="range" min="1" max="50" [(ngModel)]="brushSize" class="size-slider">
          </div>

          <div class="tool-group">
            <button class="tool-btn" (click)="clearCanvas()" title="Clear Canvas">
              🗑️ Clear
            </button>
            <button class="tool-btn" [class.active]="isEraser" (click)="toggleEraser()" title="Eraser">
              {{ isEraser ? '✏️ Draw' : '🧹 Eraser' }}
            </button>
          </div>
        </div>

        <!-- Canvas -->
        <div class="canvas-wrapper">
          <canvas 
            #drawingCanvas
            (mousedown)="startDrawing($event)"
            (mousemove)="draw($event)"
            (mouseup)="stopDrawing()"
            (mouseleave)="stopDrawing()"
            (touchstart)="onTouchStart($event)"
            (touchmove)="onTouchMove($event)"
            (touchend)="stopDrawing()">
          </canvas>
          
          <div class="canvas-info">
            <span>👥 {{ connectedUsers }} user(s) connected</span>
            <span>📍 Position: ({{ cursorX }}, {{ cursorY }})</span>
          </div>
        </div>

        <!-- Instructions -->
        <div class="instructions">
          <p>🎨 Draw on the canvas - your strokes appear on all connected users' screens in real-time!</p>
          <p>💡 Open another browser window to see the collaboration in action.</p>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .drawing-container {
      max-width: 1000px;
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
      background: linear-gradient(135deg, #f59e0b, #ef4444);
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

    .drawing-content {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .toolbar {
      display: flex;
      gap: 24px;
      flex-wrap: wrap;
      justify-content: center;
      align-items: flex-end;
      background: var(--bg-card);
      padding: 16px 24px;
      border-radius: 12px;
      border: 1px solid var(--border);
    }

    .tool-group {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .tool-group label {
      font-size: 0.875rem;
      color: var(--text-secondary);
      font-weight: 500;
    }

    .color-picker {
      display: flex;
      gap: 6px;
      align-items: center;
    }

    .color-btn {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      border: 2px solid transparent;
      cursor: pointer;
      transition: all 0.2s;
    }

    .color-btn:hover {
      transform: scale(1.1);
    }

    .color-btn.selected {
      border-color: white;
      box-shadow: 0 0 0 2px var(--primary);
    }

    .custom-color {
      width: 32px;
      height: 32px;
      border: none;
      border-radius: 50%;
      cursor: pointer;
      background: none;
    }

    .size-slider {
      width: 150px;
      height: 8px;
      border-radius: 4px;
      background: var(--bg-input);
      outline: none;
      cursor: pointer;
    }

    .size-slider::-webkit-slider-thumb {
      -webkit-appearance: none;
      width: 20px;
      height: 20px;
      border-radius: 50%;
      background: var(--primary);
      cursor: pointer;
    }

    .tool-btn {
      padding: 10px 16px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--bg-input);
      color: var(--text-primary);
      cursor: pointer;
      transition: all 0.2s;
      font-size: 0.9rem;
    }

    .tool-btn:hover {
      background: var(--primary);
    }

    .tool-btn.active {
      background: var(--primary);
      border-color: var(--primary);
    }

    .canvas-wrapper {
      background: var(--bg-card);
      border-radius: 12px;
      border: 1px solid var(--border);
      padding: 16px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
    }

    canvas {
      background: white;
      border-radius: 8px;
      cursor: crosshair;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.2);
      max-width: 100%;
      touch-action: none;
    }

    .canvas-info {
      display: flex;
      gap: 24px;
      font-size: 0.875rem;
      color: var(--text-secondary);
    }

    .instructions {
      text-align: center;
      color: var(--text-secondary);
      font-size: 0.9rem;
    }

    .instructions p {
      margin: 4px 0;
    }
  `]
})
export class DrawingComponent implements OnInit, OnDestroy, AfterViewInit {
  @ViewChild('drawingCanvas') canvasRef!: ElementRef<HTMLCanvasElement>;
  
  private ctx!: CanvasRenderingContext2D;
  private subscriptions: Subscription[] = [];
  private isDrawing = false;
  private lastX = 0;
  private lastY = 0;

  connectionClass = 'disconnected';
  connectionText = 'Disconnected';
  connectedUsers = 1;
  cursorX = 0;
  cursorY = 0;

  color = '#6366f1';
  brushSize = 5;
  isEraser = false;

  colors = [
    '#000000', '#ffffff', '#ef4444', '#f59e0b', '#22c55e', 
    '#3b82f6', '#6366f1', '#8b5cf6', '#ec4899'
  ];

  constructor(
    private signalRService: SignalRService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.signalRService.startConnection().then(() => {
      this.signalRService.joinDrawingRoom();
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

      this.signalRService.drawingPoint$.subscribe(point => {
        if (point) {
          this.drawRemotePoint(point);
        }
      }),

      this.signalRService.canvasCleared$.subscribe(cleared => {
        if (cleared) {
          this.clearLocalCanvas();
        }
      }),

      this.signalRService.drawingUsers$.subscribe(count => {
        this.connectedUsers = count;
      })
    );
  }

  ngAfterViewInit(): void {
    this.setupCanvas();
  }

  ngOnDestroy(): void {
    this.subscriptions.forEach(sub => sub.unsubscribe());
    this.signalRService.leaveDrawingRoom();
  }

  private setupCanvas(): void {
    const canvas = this.canvasRef.nativeElement;
    canvas.width = 800;
    canvas.height = 500;
    
    this.ctx = canvas.getContext('2d')!;
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';
  }

  goBack(): void {
    this.router.navigate(['/']);
  }

  toggleEraser(): void {
    this.isEraser = !this.isEraser;
  }

  startDrawing(event: MouseEvent): void {
    this.isDrawing = true;
    const { x, y } = this.getCanvasCoords(event);
    this.lastX = x;
    this.lastY = y;

    const point: DrawPoint = {
      x,
      y,
      color: this.isEraser ? '#ffffff' : this.color,
      size: this.brushSize,
      type: 'start'
    };

    this.drawLocalPoint(point);
    this.signalRService.sendDrawingPoint(point);
  }

  draw(event: MouseEvent): void {
    const { x, y } = this.getCanvasCoords(event);
    this.cursorX = Math.round(x);
    this.cursorY = Math.round(y);

    if (!this.isDrawing) return;

    const point: DrawPoint = {
      x,
      y,
      color: this.isEraser ? '#ffffff' : this.color,
      size: this.brushSize,
      type: 'draw'
    };

    this.drawLine(this.lastX, this.lastY, x, y, point.color, point.size);
    this.signalRService.sendDrawingPoint({ ...point, lastX: this.lastX, lastY: this.lastY });
    
    this.lastX = x;
    this.lastY = y;
  }

  stopDrawing(): void {
    if (this.isDrawing) {
      this.isDrawing = false;
      this.signalRService.sendDrawingPoint({
        x: this.lastX,
        y: this.lastY,
        color: this.color,
        size: this.brushSize,
        type: 'end'
      });
    }
  }

  onTouchStart(event: TouchEvent): void {
    event.preventDefault();
    const touch = event.touches[0];
    const mouseEvent = new MouseEvent('mousedown', {
      clientX: touch.clientX,
      clientY: touch.clientY
    });
    this.startDrawing(mouseEvent);
  }

  onTouchMove(event: TouchEvent): void {
    event.preventDefault();
    const touch = event.touches[0];
    const mouseEvent = new MouseEvent('mousemove', {
      clientX: touch.clientX,
      clientY: touch.clientY
    });
    this.draw(mouseEvent);
  }

  private getCanvasCoords(event: MouseEvent): { x: number; y: number } {
    const canvas = this.canvasRef.nativeElement;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY
    };
  }

  private drawLocalPoint(point: DrawPoint): void {
    this.ctx.beginPath();
    this.ctx.arc(point.x, point.y, point.size / 2, 0, Math.PI * 2);
    this.ctx.fillStyle = point.color;
    this.ctx.fill();
  }

  private drawLine(x1: number, y1: number, x2: number, y2: number, color: string, size: number): void {
    this.ctx.beginPath();
    this.ctx.moveTo(x1, y1);
    this.ctx.lineTo(x2, y2);
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = size;
    this.ctx.stroke();
  }

  private drawRemotePoint(point: any): void {
    if (point.type === 'start') {
      this.drawLocalPoint(point);
    } else if (point.type === 'draw' && point.lastX !== undefined) {
      this.drawLine(point.lastX, point.lastY, point.x, point.y, point.color, point.size);
    }
  }

  clearCanvas(): void {
    this.clearLocalCanvas();
    this.signalRService.clearCanvas();
  }

  private clearLocalCanvas(): void {
    const canvas = this.canvasRef.nativeElement;
    this.ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
}
