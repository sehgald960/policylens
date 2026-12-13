import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ENVIRONMENT } from '../core/env';
import { AUTH_API, AuthApi, AuthSession } from './auth-api';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

const SUPABASE = 'https://test.supabase.co';

async function setup(session: AuthSession | null) {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([authInterceptor])),
      provideHttpClientTesting(),
      {
        provide: ENVIRONMENT,
        useValue: { production: false, supabaseUrl: SUPABASE, supabaseAnonKey: 'anon' },
      },
      {
        provide: AUTH_API,
        useValue: {
          getSession: vi.fn<AuthApi['getSession']>().mockResolvedValue(session),
          signIn: vi.fn<AuthApi['signIn']>(),
          signOut: vi.fn<AuthApi['signOut']>(),
          onChange: vi.fn<AuthApi['onChange']>(),
        },
      },
    ],
  });
  await TestBed.inject(AuthService).ready;
  return {
    http: TestBed.inject(HttpClient),
    ctrl: TestBed.inject(HttpTestingController),
  };
}

const ANON_HEADERS = { apikey: 'anon', Authorization: 'Bearer anon' };

describe('authInterceptor', () => {
  it('sends the signed-in user token to Supabase instead of the public key', async () => {
    const { http, ctrl } = await setup({ accessToken: 'user-token', email: 's@x.com' });

    http.get(`${SUPABASE}/rest/v1/policies`, { headers: ANON_HEADERS }).subscribe();

    const req = ctrl.expectOne(`${SUPABASE}/rest/v1/policies`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer user-token');
    expect(req.request.headers.get('apikey')).toBe('anon');
  });

  it('leaves the request alone when nobody is signed in', async () => {
    const { http, ctrl } = await setup(null);

    http.get(`${SUPABASE}/rest/v1/policies`, { headers: ANON_HEADERS }).subscribe();

    const req = ctrl.expectOne(`${SUPABASE}/rest/v1/policies`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer anon');
  });

  it('never sends the token to any other website', async () => {
    const { http, ctrl } = await setup({ accessToken: 'user-token', email: 's@x.com' });

    http.get('https://example.com/data').subscribe();

    const req = ctrl.expectOne('https://example.com/data');
    expect(req.request.headers.has('Authorization')).toBe(false);
  });
});
