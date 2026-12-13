import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { ReadableHttpError, messageForStatus } from './readable-http-error';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return next(req).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse)) {
        return throwError(() => error);
      }
      if (error.status === 401 && !router.url.startsWith('/sign-in')) {
        const returnUrl = router.url;
        auth
          .signOut()
          .catch(() => undefined)
          .then(() =>
            router.navigate(['/sign-in'], { queryParams: { returnUrl } }),
          );
      }
      return throwError(
        () => new ReadableHttpError(messageForStatus(error.status), error),
      );
    }),
  );
};
