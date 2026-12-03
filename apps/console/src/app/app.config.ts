import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideHttpClient, withFetch } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { AUTH_API } from './auth/auth-api';
import { SupabaseAuthApi } from './auth/supabase-auth-api';
import { REVIEWS_API } from './reviews/reviews-api';
import { SupabaseReviewsApi } from './reviews/supabase-reviews-api';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideHttpClient(withFetch()),
    provideRouter(routes),
    { provide: REVIEWS_API, useClass: SupabaseReviewsApi },
    { provide: AUTH_API, useClass: SupabaseAuthApi },
  ],
};
