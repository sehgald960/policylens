import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { ENVIRONMENT } from '../core/env';
import { AuthService } from './auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const { supabaseUrl } = inject(ENVIRONMENT);
  const token = inject(AuthService).session()?.accessToken;

  if (!token || !supabaseUrl || !req.url.startsWith(supabaseUrl)) {
    return next(req);
  }
  return next(
    req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }),
  );
};
