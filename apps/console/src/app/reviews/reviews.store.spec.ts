import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ReadableHttpError } from '../core/readable-http-error';
import { Summary, SummaryFields } from './review.models';
import { REVIEWS_API, ReviewsApi } from './reviews-api';
import { ReviewsStore } from './reviews.store';

function summary(id: string, status: Summary['status'] = 'unverified'): Summary {
  return {
    id,
    policy_id: `policy-${id}`,
    insurer: 'Apex Health',
    policy_type: 'Health Insurance',
    sum_insured: '$500,000',
    waiting_period: '30 days',
    exclusions: 'Cosmetic surgery',
    claim_deadline: '90 days',
    status,
    created_at: '2026-11-26T08:07:37Z',
  };
}

function setup(items: Summary[] = [summary('a'), summary('b'), summary('c')]) {
  const api = {
    list: vi.fn<ReviewsApi['list']>().mockResolvedValue(items),
    submit: vi.fn<ReviewsApi['submit']>().mockResolvedValue(undefined),
  };
  TestBed.configureTestingModule({
    providers: [{ provide: REVIEWS_API, useValue: api }],
  });
  return { api, store: TestBed.inject(ReviewsStore) };
}

describe('ReviewsStore', () => {
  it('loads summaries and marks the store as loaded', async () => {
    const { store } = setup();
    expect(store.loadStatus()).toBe('idle');

    await store.load();

    expect(store.items().length).toBe(3);
    expect(store.loadStatus()).toBe('loaded');
  });

  it('sets an error status when loading fails', async () => {
    const { api, store } = setup();
    api.list.mockRejectedValue(new Error('network'));

    await store.load();

    expect(store.loadStatus()).toBe('error');
  });

  it('shows the readable reason when loading fails', async () => {
    const { api, store } = setup();
    api.list.mockRejectedValue(
      new ReadableHttpError('You appear to be offline.', new HttpErrorResponse({ status: 0 })),
    );

    await store.load();

    expect(store.loadError()).toBe('You appear to be offline.');
  });

  it('falls back to a generic reason for unexpected load errors', async () => {
    const { api, store } = setup();
    api.list.mockRejectedValue(new Error('boom'));

    await store.load();

    expect(store.loadError()).toBe('Check your connection and try again.');
  });

  it('includes the readable reason when saving fails', async () => {
    const { api, store } = setup();
    await store.load();
    store.select('a');
    api.submit.mockRejectedValue(
      new ReadableHttpError(
        'You do not have permission to do that.',
        new HttpErrorResponse({ status: 403 }),
      ),
    );

    await store.applyDecision('confirmed');

    expect(store.submitError()).toBe(
      'Could not save your decision. You do not have permission to do that.',
    );
  });

  it('counts only unverified summaries as pending', async () => {
    const { store } = setup([
      summary('a'),
      summary('b', 'confirmed'),
      summary('c', 'rejected'),
    ]);

    await store.load();

    expect(store.pendingCount()).toBe(1);
    expect(store.queue().map((s) => s.id)).toEqual(['a']);
  });

  it('exposes the selected summary', async () => {
    const { store } = setup();
    await store.load();

    store.select('b');

    expect(store.selected()?.id).toBe('b');
  });

  it('confirming lowers the pending count and clears the selection', async () => {
    const { api, store } = setup();
    await store.load();
    store.select('a');

    await store.applyDecision('confirmed');

    expect(api.submit).toHaveBeenCalledWith('a', 'confirmed', undefined);
    expect(store.items().find((s) => s.id === 'a')?.status).toBe('confirmed');
    expect(store.pendingCount()).toBe(2);
    expect(store.selected()).toBeNull();
  });

  it('an edit saves the corrected fields on the summary', async () => {
    const { api, store } = setup();
    await store.load();
    store.select('a');
    const fields: SummaryFields = {
      insurer: 'Apex Health Ltd',
      policy_type: 'Health Insurance',
      sum_insured: '$600,000',
      waiting_period: '30 days',
      exclusions: 'Cosmetic surgery',
      claim_deadline: '90 days',
    };

    await store.applyDecision('edited', fields);

    expect(api.submit).toHaveBeenCalledWith('a', 'edited', fields);
    const saved = store.items().find((s) => s.id === 'a');
    expect(saved?.status).toBe('edited');
    expect(saved?.sum_insured).toBe('$600,000');
  });

  it('keeps the summary pending and reports an error when saving fails', async () => {
    const { api, store } = setup();
    await store.load();
    store.select('a');
    api.submit.mockRejectedValue(new Error('server'));

    await store.applyDecision('confirmed');

    expect(store.items().find((s) => s.id === 'a')?.status).toBe('unverified');
    expect(store.pendingCount()).toBe(3);
    expect(store.submitError()).not.toBeNull();
    expect(store.selected()?.id).toBe('a');
  });

  it('ignores a second decision while one is still being saved', async () => {
    const { api, store } = setup();
    await store.load();
    store.select('a');
    let finish!: () => void;
    api.submit.mockReturnValue(
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    );

    const first = store.applyDecision('confirmed');
    expect(store.submitting()).toBe(true);
    await store.applyDecision('rejected');
    expect(api.submit).toHaveBeenCalledTimes(1);

    finish();
    await first;
    expect(store.submitting()).toBe(false);
  });

  it('stops showing as submitting after a failed save', async () => {
    const { api, store } = setup();
    await store.load();
    store.select('a');
    api.submit.mockRejectedValue(new Error('server'));

    await store.applyDecision('confirmed');

    expect(store.submitting()).toBe(false);
  });

  it('does nothing when no summary is selected', async () => {
    const { api, store } = setup();
    await store.load();

    await store.applyDecision('confirmed');

    expect(api.submit).not.toHaveBeenCalled();
  });
});
