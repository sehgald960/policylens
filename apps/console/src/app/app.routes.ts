import { Routes } from '@angular/router';
import { authGuard } from './auth/auth.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'policies' },
  {
    path: 'sign-in',
    loadComponent: () =>
      import('./auth/sign-in-page').then((m) => m.SignInPage),
  },
  {
    path: 'policies',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./policies/policies-page').then((m) => m.PoliciesPage),
  },
  {
    path: 'reviews',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./reviews/reviews-page').then((m) => m.ReviewsPage),
  },
];
