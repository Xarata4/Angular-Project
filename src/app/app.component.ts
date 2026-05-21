import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { UiStateService } from './core/ui-state.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent {
  readonly theme$ = this.ui.theme$;
  readonly isAuthenticated$ = this.ui.isAuthenticated$;
  readonly session$ = this.ui.session$;

  constructor(public readonly ui: UiStateService) {}

  toggleTheme(): void {
    this.ui.toggleTheme();
  }

  logout(): void {
    this.ui.logout();
  }

  getInitials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'R';
    return parts.slice(0, 2).map(part => part.charAt(0).toUpperCase()).join('');
  }
}
