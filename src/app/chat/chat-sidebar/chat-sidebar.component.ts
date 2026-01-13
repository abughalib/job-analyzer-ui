import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ChatSession } from '../../models/chat-history.model';

@Component({
    selector: 'app-chat-sidebar',
    standalone: true,
    imports: [CommonModule],
    templateUrl: './chat-sidebar.component.html',
    styleUrl: './chat-sidebar.component.scss'
})
export class ChatSidebarComponent {
    @Input() isCollapsed: boolean = false;
    @Input() sessions: ChatSession[] = [];

    @Output() toggleCancel = new EventEmitter<void>();
    @Output() newChat = new EventEmitter<void>();
    @Output() select = new EventEmitter<string>();
    @Output() delete = new EventEmitter<{ event: Event, id: string }>();
    @Output() toggle = new EventEmitter<void>();

    onNewChat() {
        this.newChat.emit();
    }

    onSelectSession(id: string) {
        this.select.emit(id);
    }

    onDeleteSession(event: Event, id: string) {
        this.delete.emit({ event, id });
    }

    onToggleSidebar() {
        this.toggle.emit();
    }
}
