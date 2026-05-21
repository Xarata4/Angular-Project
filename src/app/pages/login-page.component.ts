import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { UiStateService } from '../core/ui-state.service';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './login-page.component.html',
  styleUrls: ['./login-page.component.scss']
})
export class LoginPageComponent implements OnInit, OnDestroy {
  private readonly destroy$ = new Subject<void>();

  submitted = false;
  loading = false;
  errorMessage = '';

  form = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(6)] }),
    rememberDevice: new FormControl(true, { nonNullable: true })
  });

  constructor(
    private readonly ui: UiStateService,
    private readonly router: Router
  ) {}

  ngOnInit(): void {
    this.ui.ensureSession().pipe(takeUntil(this.destroy$)).subscribe((isAuth) => {
      if (isAuth) {
        this.router.navigateByUrl('/');
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  submit(): void {
    this.submitted = true;
    this.errorMessage = '';

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.errorMessage = 'Please enter a valid email and password.';
      return;
    }

    this.loading = true;
    const value = this.form.getRawValue();

    try {
      this.ui.login(value.email, value.password, value.rememberDevice).pipe(takeUntil(this.destroy$)).subscribe({
        next: () => {
          this.loading = false;
          this.router.navigateByUrl('/');
        },
        error: (error) => {
          this.loading = false;
          this.errorMessage = this.readErrorMessage(error);
        }
      });
    } catch (error) {
      this.loading = false;
      this.errorMessage = this.readErrorMessage(error);
    }
  }

  toggleTheme(): void {
    this.ui.toggleTheme();
  }

  get themeLabel(): string {
    return this.ui.currentTheme === 'dark' ? 'Light mode' : 'Dark mode';
  }

  private readErrorMessage(error: unknown): string {
    if (error instanceof Error && error.message) {
      return error.message;
    }

    return 'The account could not be signed in. Check your details and try again.';
  }
}
