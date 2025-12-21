import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subject, BehaviorSubject, filter } from 'rxjs';

import { ChatContent, Messages, ChatSession } from '../models/chat-history.model';
import { webSocket, WebSocketSubject } from 'rxjs/webSocket';

@Injectable({
  providedIn: 'root',
})
export class ChatService {
  private API_URL = 'http://localhost:8100/api/v1/chat';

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
      const firstMessage = currentMessages.find(m => m.type === 'Human');
      if (!firstMessage) return; // Don't save empty/AI-only starts without user intent

      const newSession: ChatSession = {
        id: Date.now().toString(),
        title: firstMessage.content.slice(0, 50) + (firstMessage.content.length > 50 ? '...' : ''),
        createdAt: Date.now(),
        messages: currentMessages
      };
      this.currentSessionId = newSession.id;
      this.sessionsSubject.next([newSession, ...sessions]);
    } else {
      // Update existing
      const index = sessions.findIndex(s => s.id === this.currentSessionId);
      if (index !== -1) {
        sessions[index] = {
          ...sessions[index],
          messages: currentMessages
        };
        // Move to top
        sessions.sort((a, b) => b.createdAt - a.createdAt);
        this.sessionsSubject.next([...sessions]);
      }
    }
    this.saveSessionsToStorage();
  }

  private processMessage(msg: string): void {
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

  public connectWebSocket(wsUrl: string): void {
    if (this.ws && !this.ws.closed) {
      console.warn('WebSocket already connected.');
      return;
    }

    this.ws = webSocket({
      url: wsUrl,
      deserializer: (e) => e.data,
    });

    this.ws.subscribe({
      next: (msg) => {
        this.processMessage(msg.toString());
      },
      error: (err) => {
        console.error('WebSocket Error: ', err);
      },
      complete: () => {
        console.info('WebSocket connection closed.');
      },
    });
  }

  public getInitialChatHistory(): Observable<Messages> {
    return this.http.get<Messages>(`${this.API_URL}/history`);
  }

  public addMessage(chatMessage: ChatContent): void {
    const currentHistory = this.chatHistorySubject.getValue();
    this.chatHistorySubject.next([...currentHistory, chatMessage]);
    this.updateCurrentSession();
  }

  public sendWebSocketMessage(message: string): void {
    if (this.ws && !this.ws.closed) {
      this.ws.next({ type: 'Human', content: message });

      this.addMessage({ type: 'Human', content: message, think: '' });
      this.addMessage({ type: 'AI', content: '', think: '' });
    } else {
      console.error('WebSocket not connected. Cannot send message.');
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
    if (this.ws) {
      this.ws.complete();
    }
  }
}
