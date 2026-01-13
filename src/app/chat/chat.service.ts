import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subject, BehaviorSubject, filter } from 'rxjs';

import {
  ChatContent,
  Messages,
  ChatSession,
} from '../models/chat-history.model';
import { webSocket, WebSocketSubject } from 'rxjs/webSocket';

@Injectable({
  providedIn: 'root',
})
export class ChatService {
  private API_URL = 'http://localhost:8100/api/v1'; // Base API URL
  private CHAT_URL = `${this.API_URL}/chat`;
  private UPLOAD_URL = `${this.API_URL}/upload/resume`;

  private chatHistorySubject = new BehaviorSubject<ChatContent[]>([]);
  public chatHistory$: Observable<ChatContent[]> =
    this.chatHistorySubject.asObservable();

  private thinkContentSubject = new Subject<string>();
  public thinkContent$ = this.thinkContentSubject.asObservable();

  private ws!: WebSocketSubject<any>;

  private streamedTokenSubject = new Subject<string>();

  private thinkMessageSubject = new BehaviorSubject<string>('');
  private contentMessageSubject = new BehaviorSubject<string>('');

  // Expose the observables
  public thinkMessage$ = this.thinkMessageSubject.asObservable();
  public contentMessage$ = this.contentMessageSubject.asObservable();

  private startedThinkMessage: boolean = false;

  public streamedToken$: Observable<string> =
    this.streamedTokenSubject.asObservable();

  public sessionsSubject = new BehaviorSubject<ChatSession[]>([]);
  public sessions$ = this.sessionsSubject.asObservable();
  private currentSessionId: string | null = null;
  private readonly STORAGE_KEY = 'chat_sessions';

  private connectionStatusSubject = new BehaviorSubject<boolean>(false);
  public connectionStatus$ = this.connectionStatusSubject.asObservable();

  private errorSubject = new Subject<string>();

  public error$ = this.errorSubject.asObservable();

  // Resume State
  private resumeIdSubject = new BehaviorSubject<string | null>(null);
  public resumeId$ = this.resumeIdSubject.asObservable();

  private resumeFilenameSubject = new BehaviorSubject<string | null>(null);
  public resumeFilename$ = this.resumeFilenameSubject.asObservable();

  private responseTimeout: any;
  private readonly RESPONSE_TIMEOUT_MS = 10000; // 10 seconds timeout
  private reconnectTimer: any;
  private readonly RECONNECT_INTERVAL_MS = 20000; // 20 seconds
  private isIntentionalClose: boolean = false;

  constructor(private http: HttpClient) {
    this.loadSessionsFromStorage();
  }

  private loadSessionsFromStorage(): void {
    const stored = localStorage.getItem(this.STORAGE_KEY);
    if (stored) {
      try {
        const sessions: ChatSession[] = JSON.parse(stored);
        this.sessionsSubject.next(sessions);
      } catch (e) {
        console.error('Failed to parse chat sessions', e);
        this.sessionsSubject.next([]);
      }
    }
  }

  private saveSessionsToStorage(): void {
    const sessions = this.sessionsSubject.getValue();
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(sessions));
  }

  public createNewSession(): void {
    this.currentSessionId = null;
    this.chatHistorySubject.next([]);
    this.clearMessages();
  }

  public selectSession(sessionId: string): void {
    const sessions = this.sessionsSubject.getValue();
    const session = sessions.find((s) => s.id === sessionId);
    if (session) {
      this.currentSessionId = session.id;
      this.chatHistorySubject.next(session.messages);
    }
  }

  private updateCurrentSession(): void {
    const currentMessages = this.chatHistorySubject.getValue();
    if (currentMessages.length === 0) return;

    let sessions = this.sessionsSubject.getValue();

    if (!this.currentSessionId) {
      // Create new session if valid messages exist
      const firstMessage = currentMessages.find((m) => m.type === 'Human');
      if (!firstMessage) return; // Don't save empty/AI-only starts without user intent

      const newSession: ChatSession = {
        id: Date.now().toString(),
        title:
          firstMessage.content.slice(0, 50) +
          (firstMessage.content.length > 50 ? '...' : ''),
        createdAt: Date.now(),
        messages: currentMessages,
      };
      this.currentSessionId = newSession.id;
      this.sessionsSubject.next([newSession, ...sessions]);
    } else {
      // Update existing
      const index = sessions.findIndex((s) => s.id === this.currentSessionId);
      if (index !== -1) {
        sessions[index] = {
          ...sessions[index],
          messages: currentMessages,
        };
        // Move to top
        this.sessionsSubject.next([...sessions]);
      }
    }
    this.saveSessionsToStorage();
  }

  public deleteSession(sessionId: string): void {
    const sessions = this.sessionsSubject.getValue();
    const updatedSessions = sessions.filter((s) => s.id !== sessionId);
    this.sessionsSubject.next(updatedSessions);
    this.saveSessionsToStorage();

    // If deleting current session, clear view or switch
    if (this.currentSessionId === sessionId) {
      if (updatedSessions.length > 0) {
        // Select the first one
        this.selectSession(updatedSessions[0].id);
      } else {
        // No sessions left, start new
        this.createNewSession();
      }
    }
  }


  public uploadResume(file: File): Observable<any> {
    const formData = new FormData();
    formData.append('file', file);

    return new Observable((observer) => {
      this.http.post<any>(this.UPLOAD_URL, formData).subscribe({
        next: (response) => {
          if (response.status === 'success') {
            this.resumeIdSubject.next(response.document_id);
            this.resumeFilenameSubject.next(response.filename);
            observer.next(response);
            observer.complete();
          } else {
            observer.error('Upload failed');
          }
        },
        error: (err) => {
          console.error('Upload Error:', err);
          observer.error(err);
        },
      });
    });
  }

  public removeResume(): void {
    this.resumeIdSubject.next(null);
    this.resumeFilenameSubject.next(null);
  }

  private processMessage(msg: string): void {
    // Clear timeout on first response
    if (this.responseTimeout) {
      clearTimeout(this.responseTimeout);
      this.responseTimeout = null;
    }

    if (msg.startsWith('<think>')) {
      this.startedThinkMessage = true;
      return;
    }

    if (msg.startsWith('</think>')) {
      this.startedThinkMessage = false;
      return;
    }

    if (this.startedThinkMessage) {
      const currentThinkMessage = this.thinkMessageSubject.getValue();
      this.thinkMessageSubject.next(currentThinkMessage + msg);
      this.updateLastThinkMessage(msg);
    } else {
      const currentContentMessage = this.contentMessageSubject.getValue();
      this.contentMessageSubject.next(currentContentMessage + msg);
      this.updateLastAIMessage(msg);
    }
  }

  public connectWebSocket(wsUrl: string, force: boolean = false): void {
    this.isIntentionalClose = false;

    // Clear any pending reconnect
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (!force && this.ws && !this.ws.closed) {
      console.warn('WebSocket already connected.');
      return;
    }

    if (force && this.ws) {
      this.ws.complete();
    }

    this.ws = webSocket({
      url: wsUrl,
      deserializer: (e) => e.data,
      openObserver: {
        next: () => {
          console.log('WebSocket connected');
          this.connectionStatusSubject.next(true);
          // Clear reconnect timer if we successfully connect
          if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
          }
        },
      },
      closeObserver: {
        next: () => {
          console.log('WebSocket disconnected');
          this.connectionStatusSubject.next(false);
        },
      },
    });

    this.ws.subscribe({
      next: (msg) => {
        this.processMessage(msg.toString());
      },
      error: (err) => {
        console.error('WebSocket Error: ', err);
        this.connectionStatusSubject.next(false);
        this.errorSubject.next(
          'WebSocket connection error. Retrying in 20s...',
        );
        this.scheduleReconnect(wsUrl);
      },
      complete: () => {
        console.info('WebSocket connection closed.');
        this.connectionStatusSubject.next(false);
        if (!this.isIntentionalClose) {
          this.scheduleReconnect(wsUrl);
        }
      },
    });
  }

  private scheduleReconnect(wsUrl: string): void {
    if (this.reconnectTimer || this.isIntentionalClose) return;

    console.log(`Scheduling reconnect in ${this.RECONNECT_INTERVAL_MS}ms`);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      console.log('Attempting to reconnect...');
      this.connectWebSocket(wsUrl);
    }, this.RECONNECT_INTERVAL_MS);
  }

  public getInitialChatHistory(): Observable<Messages> {
    return this.http.get<Messages>(`${this.CHAT_URL}/history`);
  }

  public addMessage(chatMessage: ChatContent): void {
    const currentHistory = this.chatHistorySubject.getValue();
    this.chatHistorySubject.next([...currentHistory, chatMessage]);
    this.updateCurrentSession();
  }

  public sendWebSocketMessage(message: string): void {
    if (this.ws && !this.ws.closed && this.connectionStatusSubject.getValue()) {
      const payload: any = {
        message: message,
        resume_id: this.resumeIdSubject.getValue(),
      };

      this.ws.next(payload);

      this.addMessage({ type: 'Human', content: message, think: '' });
      this.addMessage({ type: 'AI', content: '', think: '' });

      // Start timeout
      if (this.responseTimeout) {
        clearTimeout(this.responseTimeout);
      }
      this.responseTimeout = setTimeout(() => {
        this.errorSubject.next(
          'Response timed out. The server took too long to respond.',
        );
        this.responseTimeout = null;
      }, this.RESPONSE_TIMEOUT_MS);
    } else {
      console.error('WebSocket not connected. Cannot send message.');
      this.errorSubject.next(
        'Cannot send message: WebSocket is not connected.',
      );
    }
  }

  public updateLastAIMessage(newContent: string): void {
    const currentHistory = this.chatHistorySubject.getValue();

    if (currentHistory.length > 0 && newContent) {
      const lastMessage = currentHistory[currentHistory.length - 1];
      if (lastMessage.type === 'AI') {
        // Remove the space checking logic since WebSocket messages should handle their own spacing
        lastMessage.content += newContent;
        this.chatHistorySubject.next([...currentHistory]);
        this.updateCurrentSession();
      }
    }
  }

  public updateLastThinkMessage(newContent: string): void {
    const currentHistory = this.chatHistorySubject.getValue();

    if (currentHistory.length > 0 && newContent) {
      const lastMessage = currentHistory[currentHistory.length - 1];
      if (lastMessage.type === 'AI') {
        // Remove the space checking logic here as well
        lastMessage.think += newContent;
        this.chatHistorySubject.next([...currentHistory]);
        this.updateCurrentSession();
      }
    }
  }

  public clearMessages(): void {
    this.thinkMessageSubject.next('');
    this.contentMessageSubject.next('');
  }

  public clearChatHistory(): void {
    this.chatHistorySubject.next([]);
    this.updateCurrentSession(); // May not be needed if just clearing view, but createNewSession should be used instead
  }

  public closeWebSocket(): void {
    this.isIntentionalClose = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.complete();
    }
  }
}
