import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';
import { routes } from '../app.routes';
import { AUTH_API, AuthApi, AuthSession } from './auth-api';
import { authGuard } from './auth.guard';

const SESSION: AuthSession = { accessToken: 't', email: 'staff@example.com' };

@Component({ template: '' })
class Blank {}

function fakeApi(getSession: AuthApi['getSession']) {
  return {
    getSession: vi.fn<AuthApi['getSession']>(getSession),
    signIn: vi.fn<AuthApi['signIn']>(),
    signOut: vi.fn<AuthApi['signOut']>(),
    onChange: vi.fn<AuthApi['onChange']>(),
  };
}

function configure(api: ReturnType<typeof fakeApi>, withRoutes = true) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter(
        withRoutes
          ? [
              { path: 'reviews', component: Blank, canActivate: [authGuard] },
              { path: 'sign-in', component: Blank },
            ]
          : [],
      ),
      { provide: AUTH_API, useValue: api },
    ],
  });
}

function runGuard(url: string) {
  return TestBed.runInInjectionContext(() =>
    authGuard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
  );
}

describe('authGuard', () => {
  it('lets a signed-in user through', async () => {
    configure(fakeApi(async () => SESSION), false);

    await expect(runGuard('/reviews')).resolves.toBe(true);
  });

  it('sends a signed-out visitor to sign-in, remembering where they were going', async () => {
    configure(fakeApi(async () => null), false);

    const result = await runGuard('/reviews?tab=pending');

    expect(result).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe(
      '/sign-in?returnUrl=%2Freviews%3Ftab%3Dpending',
    );
  });

  it('waits for the saved session to be restored before deciding', async () => {
    let restore!: (session: AuthSession) => void;
    configure(
      fakeApi(
        () =>
          new Promise<AuthSession>((resolve) => {
            restore = resolve;
          }),
      ),
      false,
    );

    const pending = runGuard('/reviews');
    const raced = await Promise.race([pending, Promise.resolve('still waiting')]);
    expect(raced).toBe('still waiting');

    restore(SESSION);
    await expect(pending).resolves.toBe(true);
  });

  it('redirects /reviews to sign-in when signed out (acceptance check)', async () => {
    configure(fakeApi(async () => null));

    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/reviews');

    expect(TestBed.inject(Router).url).toBe('/sign-in?returnUrl=%2Freviews');
  });

  it('shows /reviews when signed in', async () => {
    configure(fakeApi(async () => SESSION));

    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/reviews');

    expect(TestBed.inject(Router).url).toBe('/reviews');
  });
});

describe('app routes', () => {
  it('protect policies and reviews with the guard but leave sign-in open', () => {
    const guarded = (path: string) =>
      routes.find((r) => r.path === path)?.canActivate ?? [];

    expect(guarded('policies')).toContain(authGuard);
    expect(guarded('reviews')).toContain(authGuard);
    expect(guarded('sign-in')).toEqual([]);
  });
});
