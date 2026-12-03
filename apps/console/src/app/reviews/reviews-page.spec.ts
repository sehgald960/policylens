import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { Summary } from './review.models';
import { REVIEWS_API, ReviewsApi } from './reviews-api';
import { ReviewsPage } from './reviews-page';

function summary(id: string, insurer: string): Summary {
  return {
    id,
    policy_id: `policy-${id}`,
    insurer,
    policy_type: 'Health Insurance',
    sum_insured: '$500,000',
    waiting_period: '30 days',
    exclusions: 'Cosmetic surgery',
    claim_deadline: '90 days',
    status: 'unverified',
    created_at: '2026-11-26T08:07:37Z',
  };
}

function setup(list: ReviewsApi['list']) {
  const api = {
    list: vi.fn<ReviewsApi['list']>(list),
    submit: vi.fn<ReviewsApi['submit']>().mockResolvedValue(undefined),
  };
  TestBed.configureTestingModule({
    providers: [{ provide: REVIEWS_API, useValue: api }],
  });
  const fixture = TestBed.createComponent(ReviewsPage);
  return { api, fixture, el: fixture.nativeElement as HTMLElement };
}

async function untilText(
  fixture: ComponentFixture<ReviewsPage>,
  el: HTMLElement,
  text: string,
) {
  await vi.waitFor(() => {
    fixture.detectChanges();
    expect(el.textContent).toContain(text);
  });
}

describe('ReviewsPage', () => {
  it('shows a skeleton while loading', () => {
    const { fixture, el } = setup(() => new Promise(() => undefined));
    fixture.detectChanges();

    expect(el.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it('lists the unverified summaries with the pending count', async () => {
    const { fixture, el } = setup(async () => [
      summary('a', 'Apex Health'),
      summary('b', 'DriveGuard Inc'),
    ]);

    await untilText(fixture, el, 'Apex Health');

    expect(el.textContent).toContain('DriveGuard Inc');
    expect(el.textContent).toContain('(2 pending)');
  });

  it('shows the empty state when nothing is waiting', async () => {
    const { fixture, el } = setup(async () => []);

    await untilText(fixture, el, 'Nothing is waiting for review.');
  });

  it('shows the edit form for the summary you select', async () => {
    const { fixture, el } = setup(async () => [summary('a', 'Apex Health')]);
    await untilText(fixture, el, 'Apex Health');

    el.querySelector<HTMLButtonElement>('.queue button')?.click();

    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(el.querySelector<HTMLInputElement>('#sum_insured')?.value).toBe(
        '$500,000',
      );
    });
  });

  it('shows an error and recovers when Retry is clicked', async () => {
    const list = vi
      .fn<ReviewsApi['list']>()
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValue([summary('a', 'Apex Health')]);
    const { fixture, el } = setup(list);
    await untilText(fixture, el, 'Could not load summaries');

    el.querySelector<HTMLButtonElement>('[role="alert"] button')?.click();

    await untilText(fixture, el, 'Apex Health');
  });
});
