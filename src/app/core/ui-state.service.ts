import { DOCUMENT } from '@angular/common';
import { Inject, Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of } from 'rxjs';

export type ThemeMode = 'light' | 'dark';

export interface AuthSessionInfo {
  displayName: string;
  email: string;
  createdAt: string;
  tokenPreview: string;
}

@Injectable({ providedIn: 'root' })
export class UiStateService {
  private readonly themeKey = 'restaurant-theme';
  private readonly authKey = 'restaurant-authenticated';
  private readonly tokenKey = 'restaurant-bearer-token';
  private readonly sessionKey = 'restaurant-session-info';

  private readonly themeSubject = new BehaviorSubject<ThemeMode>(this.readTheme());
  private readonly authSubject = new BehaviorSubject<boolean>(this.readAuth());
  private readonly sessionSubject = new BehaviorSubject<AuthSessionInfo | null>(this.readSession());
  private readonly tokenSubject = new BehaviorSubject<string | null>(this.readToken());

  readonly theme$ = this.themeSubject.asObservable();
  readonly isAuthenticated$ = this.authSubject.asObservable();
  readonly session$ = this.sessionSubject.asObservable();

  constructor(@Inject(DOCUMENT) private readonly document: Document) {
    this.applyTheme(this.themeSubject.value);
  }

  get currentTheme(): ThemeMode {
    return this.themeSubject.value;
  }

  get session(): AuthSessionInfo | null {
    return this.sessionSubject.value;
  }

  get bearerToken(): string | null {
    return this.tokenSubject.value;
  }

  get tokenPreview(): string | null {
    return this.sessionSubject.value?.tokenPreview ?? this.previewToken(this.tokenSubject.value);
  }

  isAuthenticated(): boolean {
    return this.authSubject.value;
  }

  setTheme(theme: ThemeMode): void {
    this.themeSubject.next(theme);
    this.writeStorage(this.themeKey, theme);
    this.applyTheme(theme);
  }

  toggleTheme(): void {
    this.setTheme(this.themeSubject.value === 'dark' ? 'light' : 'dark');
  }

  login(email: string, password: string, rememberDevice = true): Observable<AuthSessionInfo> {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password.trim()) {
      throw new Error('Please enter your email and password.');
    }

    const displayName = this.displayNameFromEmail(normalizedEmail);
    const token = this.buildBearerToken(normalizedEmail, displayName);

    this.setAuthenticatedSession(token, rememberDevice, {
      displayName,
      email: normalizedEmail,
      createdAt: new Date().toISOString(),
      tokenPreview: this.previewToken(token)
    });

    return of(this.sessionSubject.value as AuthSessionInfo);
  }

  register(displayName: string, email: string, password: string, rememberDevice = true): Observable<AuthSessionInfo> {
    const normalizedName = displayName.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedName || !normalizedEmail || !password.trim()) {
      throw new Error('Please fill in your name, email, and password.');
    }

    const token = this.buildBearerToken(normalizedEmail, normalizedName);

    this.setAuthenticatedSession(token, rememberDevice, {
      displayName: normalizedName,
      email: normalizedEmail,
      createdAt: new Date().toISOString(),
      tokenPreview: this.previewToken(token)
    });

    return of(this.sessionSubject.value as AuthSessionInfo);
  }

  ensureSession(): Observable<boolean> {
    const token = this.tokenSubject.value ?? this.readToken();
    if (!token) {
      return of(false);
    }

    if (!this.authSubject.value) {
      const session = this.readSession();
      if (session) {
        this.sessionSubject.next(session);
      } else {
        const email = 'guest@restaurant.local';
        const displayName = 'Guest';
        this.sessionSubject.next({
          displayName,
          email,
          createdAt: new Date().toISOString(),
          tokenPreview: this.previewToken(token)
        });
      }
      this.authSubject.next(true);
    }

    return of(true);
  }

  logout(): void {
    this.removeStorage(this.authKey);
    this.removeStorage(this.tokenKey);
    this.removeStorage(this.sessionKey);
    this.authSubject.next(false);
    this.tokenSubject.next(null);
    this.sessionSubject.next(null);
  }

  private setAuthenticatedSession(
    token: string,
    rememberDevice = true,
    session: AuthSessionInfo
  ): void {
    if (rememberDevice) {
      this.writeStorage(this.authKey, 'true');
      this.writeStorage(this.tokenKey, token);
      this.writeStorage(this.sessionKey, JSON.stringify(session));
    } else {
      this.removeStorage(this.authKey);
      this.removeStorage(this.tokenKey);
      this.removeStorage(this.sessionKey);
    }

    this.authSubject.next(true);
    this.tokenSubject.next(token);
    this.sessionSubject.next(session);
  }

  private buildBearerToken(email: string, displayName: string): string {
    const payload = {
      sub: email,
      name: displayName,
      iat: Date.now(),
      rand: this.randomId()
    };

    const encoded = this.base64UrlEncode(JSON.stringify(payload));
    return `rt.${encoded}.${this.randomId()}`;
  }

  private randomId(): string {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
      return crypto.randomUUID().replace(/-/g, '');
    }

    return Math.random().toString(36).slice(2) + Date.now().toString(36);
  }

  private previewToken(token: string | null): string {
    if (!token) {
      return '••••';
    }

    const parts = token.split('.');
    const last = parts.at(-1) ?? token;
    return `••••${last.slice(-4)}`;
  }

  private displayNameFromEmail(email: string): string {
    const local = email.split('@')[0] ?? 'Guest';
    const parts = local
      .split(/[._-]+/)
      .map((part) => part.trim())
      .filter(Boolean);

    if (!parts.length) {
      return 'Guest';
    }

    return parts
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
  }

  private base64UrlEncode(input: string): string {
    const base64 = btoa(unescape(encodeURIComponent(input)));
    return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  private readTheme(): ThemeMode {
    const saved = this.readStorage(this.themeKey);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }

    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }

    return 'light';
  }

  private readAuth(): boolean {
    return this.readStorage(this.authKey) === 'true';
  }

  private readToken(): string | null {
    return this.readStorage(this.tokenKey);
  }

  private readSession(): AuthSessionInfo | null {
    const raw = this.readStorage(this.sessionKey);
    if (!raw) {
      return null;
    }

    try {
      const parsed = JSON.parse(raw) as Partial<AuthSessionInfo>;
      if (
        typeof parsed.displayName === 'string' &&
        typeof parsed.email === 'string' &&
        typeof parsed.createdAt === 'string' &&
        typeof parsed.tokenPreview === 'string'
      ) {
        return {
          displayName: parsed.displayName,
          email: parsed.email,
          createdAt: parsed.createdAt,
          tokenPreview: parsed.tokenPreview
        };
      }
    } catch {
      // Ignore malformed session data.
    }

    return null;
  }

  private applyTheme(theme: ThemeMode): void {
    const root = this.document.documentElement;
    root.setAttribute('data-theme', theme);
    root.classList.toggle('theme-dark', theme === 'dark');
    root.classList.toggle('theme-light', theme === 'light');

    if (this.document.body) {
      this.document.body.classList.toggle('theme-dark', theme === 'dark');
      this.document.body.classList.toggle('theme-light', theme === 'light');
    }
  }

  private readStorage(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private writeStorage(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Ignore storage issues in restricted environments.
    }
  }

  private removeStorage(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      // Ignore storage issues in restricted environments.
    }
  }
}
