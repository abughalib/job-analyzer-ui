import {
  Component,
  OnDestroy,
  OnInit,
  ViewChild,
  ElementRef,
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MarkdownModule } from 'ngx-markdown';
import 'prismjs';
import 'prismjs/components/prism-python';
import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-javascript';
import 'prismjs/components/prism-css';
import 'prismjs/components/prism-scss';
import 'prismjs/components/prism-json';
import 'prismjs/components/prism-bash';
import 'prismjs/components/prism-markdown';

import { ChatService } from './chat.service';
import { ChatContent, ChatSession } from '../models/chat-history.model';

@Component({
  selector: 'app-chat',
  imports: [CommonModule, FormsModule, MarkdownModule],
  templateUrl: './chat.html',
})
export class Chat implements OnInit, OnDestroy {
  private WEBSOCKET_API: string = 'http://localhost:8100/api/v1/chat';

  isLoading: boolean = false;
  userMessage: string = '';
  chatHistory: ChatContent[] = [];
  visibleThinkMessages = new Set<number>();
  isSidebarCollapsed = false;
  sessions: ChatSession[] = [];
  isConnected: boolean = false;
  errorMessage: string | null = null;

  @ViewChild('messageInput') messageInput!: ElementRef<HTMLTextAreaElement>;
  @ViewChild('messagesContainer')
  messagesContainer!: ElementRef<HTMLDivElement>;

  toggleSidebar() {
    this.isSidebarCollapsed = !this.isSidebarCollapsed;
  }

  startNewChat() {
    this.chatService.createNewSession();
  }

  selectSession(id: string) {
    this.chatService.selectSession(id);
    // keep sidebar open
  }

  deleteSession(event: Event, id: string) {
    event.stopPropagation();
    if (confirm('Are you sure you want to delete this chat?')) {
      this.chatService.deleteSession(id);
    }
  }

  private scrollToBottom(): void {
    setTimeout(() => {
      if (this.messagesContainer) {
        const element = this.messagesContainer.nativeElement;
        element.scrollTop = element.scrollHeight;
      }
    });
  }

  toggleThink(index: number) {
    if (this.visibleThinkMessages.has(index)) {
      this.visibleThinkMessages.delete(index);
    } else {
      this.visibleThinkMessages.add(index);
    }
  }

  handleKeyDown(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      this.addMessage();
    }
  }

  autoGrow(element: HTMLTextAreaElement): void {
    element.style.height = 'auto';
    element.style.height = element.scrollHeight + 2 + 'px';

    const maxHeight = 200;
    if (parseInt(element.style.height) > maxHeight) {
      element.style.height = maxHeight + 'px';
      element.style.overflowY = 'auto';
    } else {
      element.style.overflowY = 'hidden';
    }
  }

  private resetTextarea() {
    if (this.messageInput?.nativeElement) {
      this.messageInput.nativeElement.style.height = '60px';
      this.messageInput.nativeElement.style.overflowY = 'hidden';
    }
  }

  isThinkVisible(index: number): boolean {
    return this.visibleThinkMessages.has(index);
  }

  constructor(public chatService: ChatService) {
    // Chat Service
  }

  async addMessage(): Promise<void> {
    if (!this.userMessage?.trim() || this.isLoading) return;

    this.isLoading = true;
    try {
      if (this.userMessage.trim()) {
        this.chatService.sendWebSocketMessage(this.userMessage);
        this.userMessage = '';
        this.resetTextarea();
      }
    } finally {
      this.isLoading = false;
    }
  }

  ngOnInit() {
    this.chatService.connectWebSocket(this.WEBSOCKET_API);

    this.chatService.connectionStatus$.subscribe((status) => {
      this.isConnected = status;
    });

    this.chatService.error$.subscribe((err) => {
      this.errorMessage = err;
      setTimeout(() => {
        this.errorMessage = null;
      }, 5000);
    });

    this.chatService.chatHistory$.subscribe((history) => {
      this.chatHistory = history;
      this.scrollToBottom();
    });
    this.chatService.sessions$.subscribe((sessions) => {
      this.sessions = sessions;
    });
  }

  ngAfterViewInit() {
    const messageInput = this.messageInput?.nativeElement;
    if (messageInput) {
      this.autoGrow(messageInput);
    }
  }

  ngOnDestroy(): void {
    this.chatService.closeWebSocket();
  }
}
