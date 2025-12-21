import { Injectable, signal, effect, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

@Injectable({
    providedIn: 'root'
})
export class ThemeService {
    private readonly platformId = inject(PLATFORM_ID);

    // Use a signal for reactive state
    darkMode = signal<boolean>(false);

    constructor() {
        if (isPlatformBrowser(this.platformId)) {
            this.initializeTheme();
        }
    }

    private initializeTheme() {
        const savedTheme = localStorage.getItem('theme');
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

        // Default to saved theme or system preference
        const isDark = savedTheme === 'dark' || (!savedTheme && prefersDark);
        this.darkMode.set(isDark);

        // Apply initial class
        this.updateHtmlClass(isDark);
    }

    toggleTheme() {
        this.darkMode.update(d => !d);
        const isDark = this.darkMode();
        if (isPlatformBrowser(this.platformId)) {
            localStorage.setItem('theme', isDark ? 'dark' : 'light');
            this.updateHtmlClass(isDark);
        } else {
            console.warn('Not running in browser platform, skipping DOM update');
        }
    }

    private updateHtmlClass(isDark: boolean) {
        const html = document.documentElement;
        if (isDark) {
            html.classList.add('dark');
        } else {
            html.classList.remove('dark');
        }
    }
}
