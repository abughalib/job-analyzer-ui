import { Component, signal, inject } from '@angular/core';
import { Chat } from './chat/chat';
import { ThemeService } from './core/services/theme.service';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-root',
  imports: [Chat, CommonModule],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly title = signal('job-analyzer');
  protected readonly themeService = inject(ThemeService);
}
