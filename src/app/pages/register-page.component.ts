import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { UiStateService } from '../core/ui-state.service';

@Component({
  selector: 'app-register-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './register-page.component.html',
  styleUrls: ['./register-page.component.scss']
})
export class RegisterPageComponent implements OnInit, OnDestroy {
  private readonly destroy$ = new Subject<void>();

  submitted = false;
  loading = false;
  errorMessage = '';

  form = new FormGroup({
    displayName: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(2)] }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(6)] }),
    confirmPassword: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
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
      this.errorMessage = 'Please complete all fields to create your account.';
      return;
    }

    const value = this.form.getRawValue();
    if (value.password !== value.confirmPassword) {
      this.errorMessage = 'Passwords do not match.';
      return;
    }

    this.loading = true;

    try {
      this.ui.register(value.displayName, value.email, value.password, value.rememberDevice).pipe(takeUntil(this.destroy$)).subscribe({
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

    return 'The account could not be created. Check your details and try again.';
  }
}
