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

import { ChatSidebarComponent } from './chat-sidebar/chat-sidebar.component';

@Component({
  selector: 'app-chat',
  imports: [CommonModule, FormsModule, MarkdownModule, ChatSidebarComponent],
  templateUrl: './chat.html',
  styleUrl: './chat.scss'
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

  // Scroll State
  isUserAtBottom: boolean = true;

  errorMessage: string | null = null;

  // File Upload State
  resumeFilename: string | null = null;
  isUploading: boolean = false;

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

  handleFileUpload(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      const file = input.files[0];
      this.isUploading = true;
      this.chatService.uploadResume(file).subscribe({
        next: () => {
          this.isUploading = false;
          input.value = ''; // Reset input
        },
        error: (err) => {
          this.isUploading = false;
          this.errorMessage = 'Failed to upload resume';
          setTimeout(() => this.errorMessage = null, 3000);
          input.value = ''; // Reset input
        }
      });
    }
  }

  removeAttachment(): void {
    this.chatService.removeResume();
  }

  triggerFileInput(): void {
    const fileInput = document.getElementById('fileInput') as HTMLInputElement;
    if (fileInput) {
      fileInput.click();
    }
  }

  private scrollToBottom(): void {
    if (!this.isUserAtBottom) return;

    setTimeout(() => {
      if (this.messagesContainer) {
        const element = this.messagesContainer.nativeElement;
        element.scrollTop = element.scrollHeight;
      }
    });
  }

  onScroll(): void {
    if (this.messagesContainer) {
      const element = this.messagesContainer.nativeElement;
      const atBottom = element.scrollHeight - element.scrollTop - element.clientHeight < 50;
      this.isUserAtBottom = atBottom;
    }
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

  public retryConnection(): void {
    this.chatService.connectWebSocket(this.WEBSOCKET_API, true);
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
        this.isUserAtBottom = true; // Force scroll on new message
        this.scrollToBottom();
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

    this.chatService.resumeFilename$.subscribe((filename) => {
      this.resumeFilename = filename;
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
