import { inject } from '@angular/core';
import { CanMatchFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { UiStateService } from './ui-state.service';

export const authGuard: CanMatchFn = () => {
  const ui = inject(UiStateService);
  const router = inject(Router);

  return ui.ensureSession().pipe(
    map((isAuthenticated) => (isAuthenticated ? true : router.createUrlTree(['/login'])))
  );
};
