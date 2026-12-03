import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { SignInFailure } from './auth-api';
import { AuthService } from './auth.service';

const FAILURE_MESSAGES: Record<SignInFailure, string> = {
  'invalid-credentials': 'Incorrect email or password.',
  network: 'Could not reach the server. Check your connection and try again.',
  unknown: 'Something went wrong. Please try again.',
};

@Component({
  selector: 'app-sign-in-page',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sign-in-page.html',
  styleUrl: './sign-in-page.scss',
})
export class SignInPage {
  readonly #auth = inject(AuthService);
  readonly #router = inject(Router);
  readonly #route = inject(ActivatedRoute);
  readonly #fb = inject(NonNullableFormBuilder);

  protected readonly form = this.#fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected errorFor(name: 'email' | 'password'): string | null {
    const control = this.form.controls[name];
    if (!control.touched || !control.errors) {
      return null;
    }
    if (name === 'email') {
      return control.errors['required']
        ? 'Enter your email address.'
        : 'Enter a valid email address.';
    }
    return 'Enter your password.';
  }

  protected async submit(): Promise<void> {
    if (this.submitting()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.errorMessage.set(null);

    const { email, password } = this.form.getRawValue();
    const result = await this.#auth.signIn(email.trim(), password);
    this.submitting.set(false);

    if (result.ok) {
      await this.#router.navigateByUrl(this.#returnUrl());
      return;
    }
    this.errorMessage.set(FAILURE_MESSAGES[result.reason]);
  }

  #returnUrl(): string {
    const url = this.#route.snapshot.queryParamMap.get('returnUrl');
    const isLocalPath =
      !!url &&
      url.startsWith('/') &&
      !url.startsWith('//') &&
      !url.startsWith('/\\');
    return isLocalPath ? url : '/policies';
  }
}
