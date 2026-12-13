import { InjectionToken } from '@angular/core';

export interface AuthSession {
  accessToken: string;
  email: string;
}

export type SignInFailure = 'invalid-credentials' | 'network' | 'unknown';

export type SignInResult =
  | { ok: true; session: AuthSession }
  | { ok: false; reason: SignInFailure };

export interface AuthApi {
  getSession(): Promise<AuthSession | null>;
  signIn(email: string, password: string): Promise<SignInResult>;
  signOut(): Promise<void>;
  onChange(listener: (session: AuthSession | null) => void): void;
}

export const AUTH_API = new InjectionToken<AuthApi>('AUTH_API');
