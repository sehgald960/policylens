import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ReviewDecision, Summary, SummaryFields } from './review.models';

const MAX_LENGTH: Record<keyof SummaryFields, number> = {
  insurer: 100,
  policy_type: 100,
  sum_insured: 50,
  waiting_period: 50,
  exclusions: 1000,
  claim_deadline: 100,
};

function notBlank(control: AbstractControl<string>): ValidationErrors | null {
  return control.value.trim() ? null : { blank: true };
}

function validatorsFor(field: keyof SummaryFields) {
  return [Validators.required, notBlank, Validators.maxLength(MAX_LENGTH[field])];
}

function fieldsOf(summary: Summary): SummaryFields {
  return {
    insurer: summary.insurer,
    policy_type: summary.policy_type,
    sum_insured: summary.sum_insured,
    waiting_period: summary.waiting_period,
    exclusions: summary.exclusions,
    claim_deadline: summary.claim_deadline,
  };
}

@Component({
  selector: 'app-summary-form',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './summary-form.html',
  styleUrl: './summary-form.scss',
})
export class SummaryForm {
  readonly summary = input.required<Summary>();
  readonly busy = input(false);
  readonly decided = output<{
    decision: ReviewDecision;
    fields?: SummaryFields;
  }>();

  readonly #fb = inject(NonNullableFormBuilder);

  protected readonly fields: {
    name: keyof SummaryFields;
    label: string;
    multiline?: boolean;
  }[] = [
    { name: 'insurer', label: 'Insurer' },
    { name: 'policy_type', label: 'Policy type' },
    { name: 'sum_insured', label: 'Sum insured' },
    { name: 'waiting_period', label: 'Waiting period' },
    { name: 'exclusions', label: 'Exclusions', multiline: true },
    { name: 'claim_deadline', label: 'Claim deadline' },
  ];

  protected readonly form = this.#fb.group({
    insurer: ['', validatorsFor('insurer')],
    policy_type: ['', validatorsFor('policy_type')],
    sum_insured: ['', validatorsFor('sum_insured')],
    waiting_period: ['', validatorsFor('waiting_period')],
    exclusions: ['', validatorsFor('exclusions')],
    claim_deadline: ['', validatorsFor('claim_deadline')],
  });

  constructor() {
    effect(() => {
      this.form.reset(fieldsOf(this.summary()));
    });
  }

  protected errorFor(name: keyof SummaryFields): string | null {
    const control = this.form.controls[name];
    if (!control.touched || !control.errors) {
      return null;
    }
    if (control.errors['maxlength']) {
      return `Use at most ${MAX_LENGTH[name]} characters.`;
    }
    return 'This field is required.';
  }

  protected decide(decision: 'confirmed' | 'rejected'): void {
    this.decided.emit({ decision });
  }

  protected discardEdits(): void {
    this.form.reset(fieldsOf(this.summary()));
  }

  protected saveEdits(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.decided.emit({
      decision: 'edited',
      fields: this.form.getRawValue(),
    });
  }
}
