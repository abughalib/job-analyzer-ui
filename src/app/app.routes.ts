import { Routes } from '@angular/router';
import { Chat } from './chat/chat';
import { SettingsComponent } from './settings/settings.component';

export const routes: Routes = [
  { path: '', component: Chat },
  { path: 'settings', component: SettingsComponent },
  { path: '**', redirectTo: '' },
];
