import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { SignalRService } from './signalr.service';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class DemoApiService {
  private readonly apiUrl = `${environment.apiUrl}/api/demo`;

  constructor(
    private http: HttpClient,
    private signalRService: SignalRService
  ) {}

  sendNotification(type: string, title: string, message: string, target: string = 'all'): Observable<any> {
    let headers = new HttpHeaders();
    
    if (target === 'me') {
      const connectionId = this.signalRService.getConnectionId();
      if (connectionId) {
        headers = headers.set('X-SignalR-ConnectionId', connectionId);
      }
    }
    
    return this.http.post(`${this.apiUrl}/notify`, { type, title, message, target }, { headers });
  }

  startBatchJob(itemCount: number): Observable<any> {
    return this.http.post(`${this.apiUrl}/batch`, { itemCount });
  }

  simulateApiCall(delayMs: number, shouldFail: boolean): Observable<any> {
    return this.http.post(`${this.apiUrl}/simulate-api`, { delayMs, shouldFail });
  }
}
