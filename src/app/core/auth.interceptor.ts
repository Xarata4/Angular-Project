import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { UiStateService } from './ui-state.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const ui = inject(UiStateService);
  const token = ui.bearerToken;

  if (!token) {
    return next(req);
  }

  return next(
    req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`
      }
    })
  );
};
