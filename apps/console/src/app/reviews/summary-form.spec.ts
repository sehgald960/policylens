import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { Summary } from './review.models';
import { SummaryForm } from './summary-form';

const SUMMARY: Summary = {
  id: 'a',
  policy_id: 'policy-a',
  insurer: 'Apex Health',
  policy_type: 'Health Insurance',
  sum_insured: '$500,000',
  waiting_period: '30 days',
  exclusions: 'Cosmetic surgery',
  claim_deadline: '90 days',
  status: 'unverified',
  created_at: '2026-11-26T08:07:37Z',
};

function setup(summary: Summary = SUMMARY) {
  const fixture = TestBed.createComponent(SummaryForm);
  fixture.componentRef.setInput('summary', summary);
  const decided = vi.fn();
  fixture.componentInstance.decided.subscribe(decided);
  fixture.detectChanges();
  fixture.detectChanges();
  return { fixture, decided, el: fixture.nativeElement as HTMLElement };
}

function control(el: HTMLElement, id: string) {
  const found = el.querySelector<HTMLInputElement | HTMLTextAreaElement>(`#${id}`);
  if (!found) {
    throw new Error(`No field #${id}`);
  }
  return found;
}

function type(
  fixture: ComponentFixture<SummaryForm>,
  id: string,
  value: string,
) {
  const field = control(fixture.nativeElement, id);
  field.value = value;
  field.dispatchEvent(new Event('input'));
  field.dispatchEvent(new Event('blur'));
  fixture.detectChanges();
}

function saveButton(el: HTMLElement) {
  return el.querySelector<HTMLButtonElement>('button[type="submit"]')!;
}

describe('SummaryForm', () => {
  it('fills the fields from the summary', () => {
    const { el } = setup();

    expect(control(el, 'insurer').value).toBe('Apex Health');
    expect(control(el, 'exclusions').value).toBe('Cosmetic surgery');
  });

  it('shows a required error for an empty field', () => {
    const { fixture, el } = setup();

    type(fixture, 'insurer', '');

    expect(el.textContent).toContain('This field is required.');
  });

  it('treats a field with only spaces as empty', () => {
    const { fixture, el } = setup();

    type(fixture, 'sum_insured', '   ');

    expect(el.textContent).toContain('This field is required.');
  });

  it('shows a length error for text that is too long', () => {
    const { fixture, el } = setup();

    type(fixture, 'insurer', 'x'.repeat(101));

    expect(el.textContent).toContain('Use at most 100 characters.');
  });

  it('keeps Save edits disabled until something changes', () => {
    const { fixture, el } = setup();
    expect(saveButton(el).disabled).toBe(true);

    type(fixture, 'sum_insured', '$600,000');

    expect(saveButton(el).disabled).toBe(false);
  });

  it('does not emit and shows errors when saving an invalid form', () => {
    const { fixture, decided, el } = setup();
    type(fixture, 'insurer', '');

    saveButton(el).click();
    fixture.detectChanges();

    expect(decided).not.toHaveBeenCalled();
    expect(el.textContent).toContain('This field is required.');
  });

  it('emits an edited decision with all six fields when valid', () => {
    const { fixture, decided, el } = setup();
    type(fixture, 'sum_insured', '$600,000');

    saveButton(el).click();

    expect(decided).toHaveBeenCalledWith({
      decision: 'edited',
      fields: {
        insurer: 'Apex Health',
        policy_type: 'Health Insurance',
        sum_insured: '$600,000',
        waiting_period: '30 days',
        exclusions: 'Cosmetic surgery',
        claim_deadline: '90 days',
      },
    });
  });

  it('resets to the new values when a different summary is selected', () => {
    const { fixture, el } = setup();
    type(fixture, 'insurer', 'Changed');

    fixture.componentRef.setInput('summary', { ...SUMMARY, id: 'b', insurer: 'DriveGuard Inc' });
    fixture.detectChanges();
    fixture.detectChanges();

    expect(control(el, 'insurer').value).toBe('DriveGuard Inc');
    expect(saveButton(el).disabled).toBe(true);
  });
});
