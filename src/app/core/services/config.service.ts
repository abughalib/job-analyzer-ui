import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AppConfig } from '../models/app-config.model';

@Injectable({
    providedIn: 'root',
})
export class ConfigService {
    private apiUrl = 'http://localhost:8100/api/v1/config';

    constructor(private http: HttpClient) { }

    getConfig(): Observable<AppConfig> {
        return this.http.get<AppConfig>(this.apiUrl);
    }

    updateConfig(config: AppConfig): Observable<AppConfig> {
        return this.http.post<AppConfig>(this.apiUrl, config);
    }

    getSchema(): Observable<any> {
        return this.http.get<any>(`${this.apiUrl}/schema`);
    }
}
