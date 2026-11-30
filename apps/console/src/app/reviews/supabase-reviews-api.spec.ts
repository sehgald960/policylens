import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ENVIRONMENT } from '../core/env';
import { SummaryFields } from './review.models';
import { SupabaseReviewsApi } from './supabase-reviews-api';

const BASE = 'https://test.supabase.co/rest/v1';

function setup() {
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
    ],
  });
  return {
    api: TestBed.inject(SupabaseReviewsApi),
    http: TestBed.inject(HttpTestingController),
  };
}

describe('SupabaseReviewsApi', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('lists summaries with auth headers and a stable order', async () => {
    const { api, http } = setup();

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
    const { api, http } = setup();

    const done = api.submit('s1', 'confirmed');

    const review = http.expectOne(`${BASE}/reviews`);
    expect(review.request.method).toBe('POST');
    expect(review.request.body).toEqual({
      summary_id: 's1',
      reviewer: 'console-staff',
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
    const { api, http } = setup();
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

  it('does not update the summary when recording the review fails', async () => {
    const { api, http } = setup();

    const done = api.submit('s1', 'rejected');
    http
      .expectOne(`${BASE}/reviews`)
      .flush('boom', { status: 500, statusText: 'Server Error' });

    await expect(done).rejects.toBeTruthy();
    http.expectNone((r) => r.url === `${BASE}/summaries`);
  });
});
