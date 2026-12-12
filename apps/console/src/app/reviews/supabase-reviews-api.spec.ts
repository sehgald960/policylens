import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AUTH_API, AuthApi, AuthSession } from '../auth/auth-api';
import { AuthService } from '../auth/auth.service';
import { ENVIRONMENT } from '../core/env';
import { SummaryFields } from './review.models';
import { SupabaseReviewsApi } from './supabase-reviews-api';

const BASE = 'https://test.supabase.co/rest/v1';
const SESSION: AuthSession = { accessToken: 't', email: 'staff@example.com' };

async function setup(session: AuthSession | null = SESSION) {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      {
        provide: ENVIRONMENT,
        useValue: {
          production: false,
          supabaseUrl: 'https://test.supabase.co',
          supabaseAnonKey: 'test-key',
        },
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
    api: TestBed.inject(SupabaseReviewsApi),
    http: TestBed.inject(HttpTestingController),
  };
}

describe('SupabaseReviewsApi', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('lists summaries with auth headers and a stable order', async () => {
    const { api, http } = await setup();

    const result = api.list();
    const req = http.expectOne((r) => r.url === `${BASE}/summaries`);
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('apikey')).toBe('test-key');
    expect(req.request.headers.get('Authorization')).toBe('Bearer test-key');
    expect(req.request.params.get('order')).toBe('created_at.desc,id.asc');
    req.flush([]);

    await expect(result).resolves.toEqual([]);
  });

  it('records the review first, then updates only the status for a confirm', async () => {
    const { api, http } = await setup();

    const done = api.submit('s1', 'confirmed');

    const review = http.expectOne(`${BASE}/reviews`);
    expect(review.request.method).toBe('POST');
    expect(review.request.body).toEqual({
      summary_id: 's1',
      reviewer: 'staff@example.com',
      decision: 'confirmed',
    });
    expect(review.request.headers.get('Prefer')).toBe('return=minimal');
    review.flush(null);

    const patch = await vi.waitFor(() =>
      http.expectOne((r) => r.url === `${BASE}/summaries`),
    );
    expect(patch.request.method).toBe('PATCH');
    expect(patch.request.params.get('id')).toBe('eq.s1');
    expect(patch.request.body).toEqual({ status: 'confirmed' });
    patch.flush(null);

    await expect(done).resolves.toBeUndefined();
  });

  it('sends the corrected fields along with the status for an edit', async () => {
    const { api, http } = await setup();
    const fields: SummaryFields = {
      insurer: 'Apex Health Ltd',
      policy_type: 'Health Insurance',
      sum_insured: '$600,000',
      waiting_period: '30 days',
      exclusions: 'Cosmetic surgery',
      claim_deadline: '90 days',
    };

    const done = api.submit('s1', 'edited', fields);
    http.expectOne(`${BASE}/reviews`).flush(null);

    const patch = await vi.waitFor(() =>
      http.expectOne((r) => r.url === `${BASE}/summaries`),
    );
    expect(patch.request.body).toEqual({ ...fields, status: 'edited' });
    patch.flush(null);

    await done;
  });

  it('refuses to record a review when nobody is signed in', async () => {
    const { api, http } = await setup(null);

    await expect(api.submit('s1', 'confirmed')).rejects.toThrow('signed-in user');

    http.expectNone(`${BASE}/reviews`);
  });

  it('does not update the summary when recording the review fails', async () => {
    const { api, http } = await setup();

    const done = api.submit('s1', 'rejected');
    http
      .expectOne(`${BASE}/reviews`)
      .flush('boom', { status: 500, statusText: 'Server Error' });

    await expect(done).rejects.toBeTruthy();
    http.expectNone((r) => r.url === `${BASE}/summaries`);
  });
});
