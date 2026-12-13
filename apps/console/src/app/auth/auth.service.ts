import { Injectable, computed, inject, signal } from '@angular/core';
import { AUTH_API, AuthSession, SignInFailure } from './auth-api';

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly #api = inject(AUTH_API);
  readonly #session = signal<AuthSession | null>(null);

  readonly session = this.#session.asReadonly();
  readonly isSignedIn = computed(() => this.#session() !== null);
  readonly email = computed(() => this.#session()?.email ?? null);
  readonly ready: Promise<void>;

  constructor() {
    this.#api.onChange((session) => this.#session.set(session));
    this.ready = this.#api.getSession().then(
      (session) => this.#session.set(session),
      () => this.#session.set(null),
    );
  }

  async signIn(
    email: string,
    password: string,
  ): Promise<{ ok: true } | { ok: false; reason: SignInFailure }> {
    const result = await this.#api.signIn(email, password);
    if (!result.ok) {
      return result;
    }
    this.#session.set(result.session);
    return { ok: true };
  }

  async signOut(): Promise<void> {
    try {
      await this.#api.signOut();
    } finally {
      this.#session.set(null);
    }
  }
}
