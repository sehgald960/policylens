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

function buttonByText(el: HTMLElement, text: string) {
  const found = Array.from(el.querySelectorAll('button')).find(
    (b) => b.textContent?.trim() === text,
  );
  if (!found) {
    throw new Error(`No button "${text}"`);
  }
  return found;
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

  it('Confirm emits a confirmed decision with no fields', () => {
    const { decided, el } = setup();

    buttonByText(el, 'Confirm').click();

    expect(decided).toHaveBeenCalledWith({ decision: 'confirmed' });
  });

  it('Reject emits a rejected decision', () => {
    const { decided, el } = setup();

    buttonByText(el, 'Reject').click();

    expect(decided).toHaveBeenCalledWith({ decision: 'rejected' });
  });

  it('disables Confirm once there are unsaved edits', () => {
    const { fixture, el } = setup();
    expect(buttonByText(el, 'Confirm').disabled).toBe(false);

    type(fixture, 'sum_insured', '$600,000');

    expect(buttonByText(el, 'Confirm').disabled).toBe(true);
    expect(el.textContent).toContain('You have unsaved edits.');
  });

  it('Discard edits restores the original values and re-enables Confirm', () => {
    const { fixture, el } = setup();
    type(fixture, 'sum_insured', '$600,000');

    buttonByText(el, 'Discard edits').click();
    fixture.detectChanges();

    expect(control(el, 'sum_insured').value).toBe('$500,000');
    expect(buttonByText(el, 'Confirm').disabled).toBe(false);
  });

  it('disables every action while a save is in progress', () => {
    const { fixture, el } = setup();
    type(fixture, 'sum_insured', '$600,000');

    fixture.componentRef.setInput('busy', true);
    fixture.detectChanges();

    expect(buttonByText(el, 'Confirm').disabled).toBe(true);
    expect(buttonByText(el, 'Save edits').disabled).toBe(true);
    expect(buttonByText(el, 'Reject').disabled).toBe(true);
    expect(buttonByText(el, 'Discard edits').disabled).toBe(true);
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
