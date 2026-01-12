import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class DemoApiService {
  private readonly apiUrl = 'http://localhost:5000/api/demo';

  constructor(private http: HttpClient) {}

  sendNotification(type: string, title: string, message: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/notify`, { type, title, message });
  }

  startBatchJob(itemCount: number): Observable<any> {
    return this.http.post(`${this.apiUrl}/batch`, { itemCount });
  }

  simulateApiCall(delayMs: number, shouldFail: boolean): Observable<any> {
    return this.http.post(`${this.apiUrl}/simulate-api`, { delayMs, shouldFail });
  }
}
