import { Injectable, inject } from '@angular/core';
import { AuthError, Session, createClient } from '@supabase/supabase-js';
import { ENVIRONMENT } from '../core/env';
import { AuthApi, AuthSession, SignInFailure, SignInResult } from './auth-api';

function toSession(session: Session | null): AuthSession | null {
  return session
    ? { accessToken: session.access_token, email: session.user.email ?? '' }
    : null;
}

function failureOf(error: AuthError | null): SignInFailure {
  if (error?.code === 'invalid_credentials') {
    return 'invalid-credentials';
  }
  if (error?.name === 'AuthRetryableFetchError') {
    return 'network';
  }
  return 'unknown';
}

@Injectable({ providedIn: 'root' })
export class SupabaseAuthApi implements AuthApi {
  readonly #client = (() => {
    const env = inject(ENVIRONMENT);
    return createClient(env.supabaseUrl, env.supabaseAnonKey);
  })();

  async getSession(): Promise<AuthSession | null> {
    const { data } = await this.#client.auth.getSession();
    return toSession(data.session);
  }

  async signIn(email: string, password: string): Promise<SignInResult> {
    const { data, error } = await this.#client.auth.signInWithPassword({
      email,
      password,
    });
    const session = toSession(data.session);
    return session ? { ok: true, session } : { ok: false, reason: failureOf(error) };
  }

  async signOut(): Promise<void> {
    await this.#client.auth.signOut();
  }

  onChange(listener: (session: AuthSession | null) => void): void {
    this.#client.auth.onAuthStateChange((_event, session) =>
      listener(toSession(session)),
    );
  }
}
