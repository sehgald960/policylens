import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { vi } from 'vitest';
import { AUTH_API, AuthApi } from '../auth/auth-api';
import { errorInterceptor } from './error.interceptor';
import { ReadableHttpError } from './readable-http-error';

@Component({ template: '' })
class Blank {}

function setup() {
  const api = {
    getSession: vi.fn<AuthApi['getSession']>().mockResolvedValue(null),
    signIn: vi.fn<AuthApi['signIn']>(),
    signOut: vi.fn<AuthApi['signOut']>().mockResolvedValue(undefined),
    onChange: vi.fn<AuthApi['onChange']>(),
  };
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([errorInterceptor])),
      provideHttpClientTesting(),
      provideRouter([
        { path: 'reviews', component: Blank },
        { path: 'sign-in', component: Blank },
      ]),
      { provide: AUTH_API, useValue: api },
    ],
  });
  return {
    api,
    http: TestBed.inject(HttpClient),
    ctrl: TestBed.inject(HttpTestingController),
    router: TestBed.inject(Router),
  };
}

async function fail(status: number) {
  const ctx = setup();
  const caught = firstValueFrom(ctx.http.get('/data')).catch((e: unknown) => e);
  const req = ctx.ctrl.expectOne('/data');
  if (status === 0) {
    req.error(new ProgressEvent('error'));
  } else {
    req.flush('nope', { status, statusText: 'Error' });
  }
  return { ...ctx, error: await caught };
}

describe('errorInterceptor', () => {
  it.each([
    [0, 'offline'],
    [400, 'could not be completed'],
    [403, 'do not have permission'],
    [404, 'could not find'],
    [429, 'Too many requests'],
    [500, 'server had a problem'],
    [503, 'server had a problem'],
  ])('turns a %i failure into a readable message', async (status, expected) => {
    const { error } = await fail(status);

    expect(error).toBeInstanceOf(ReadableHttpError);
    expect((error as ReadableHttpError).message).toContain(expected);
    expect((error as ReadableHttpError).status).toBe(status);
  });

  it('passes successful responses through untouched', async () => {
    const { http, ctrl } = setup();

    const result = firstValueFrom(http.get('/data'));
    ctrl.expectOne('/data').flush({ ok: true });

    await expect(result).resolves.toEqual({ ok: true });
  });

  it('signs out and goes to sign-in when the session has expired', async () => {
    const { api, router, http, ctrl } = setup();
    await router.navigateByUrl('/reviews');

    const caught = firstValueFrom(http.get('/data')).catch((e: unknown) => e);
    ctrl.expectOne('/data').flush('expired', { status: 401, statusText: 'Unauthorized' });

    expect(((await caught) as ReadableHttpError).message).toContain('session has expired');
    await vi.waitFor(() =>
      expect(router.url).toBe('/sign-in?returnUrl=%2Freviews'),
    );
    expect(api.signOut).toHaveBeenCalled();
  });

  it('does not redirect again when a 401 happens on the sign-in page', async () => {
    const { api, router, http, ctrl } = setup();
    await router.navigateByUrl('/sign-in');

    const caught = firstValueFrom(http.get('/data')).catch((e: unknown) => e);
    ctrl.expectOne('/data').flush('no', { status: 401, statusText: 'Unauthorized' });
    await caught;

    expect(api.signOut).not.toHaveBeenCalled();
    expect(router.url).toBe('/sign-in');
  });
});
