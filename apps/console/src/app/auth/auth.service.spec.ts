import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AUTH_API, AuthApi, AuthSession } from './auth-api';
import { AuthService } from './auth.service';

const SESSION: AuthSession = { accessToken: 'token-1', email: 'staff@example.com' };

function setup(stored: AuthSession | null | Error = null) {
  let listener: (session: AuthSession | null) => void = () => undefined;
  const api = {
    getSession: vi
      .fn<AuthApi['getSession']>()
      .mockImplementation(() =>
        stored instanceof Error ? Promise.reject(stored) : Promise.resolve(stored),
      ),
    signIn: vi.fn<AuthApi['signIn']>(),
    signOut: vi.fn<AuthApi['signOut']>().mockResolvedValue(undefined),
    onChange: vi.fn<AuthApi['onChange']>((cb) => {
      listener = cb;
    }),
  };
  TestBed.configureTestingModule({
    providers: [{ provide: AUTH_API, useValue: api }],
  });
  return {
    api,
    auth: TestBed.inject(AuthService),
    emit: (session: AuthSession | null) => listener(session),
  };
}

describe('AuthService', () => {
  it('starts signed out and stays signed out when no session is stored', async () => {
    const { auth } = setup(null);

    await auth.ready;

    expect(auth.isSignedIn()).toBe(false);
    expect(auth.email()).toBeNull();
  });

  it('restores a stored session on startup', async () => {
    const { auth } = setup(SESSION);

    await auth.ready;

    expect(auth.isSignedIn()).toBe(true);
    expect(auth.email()).toBe('staff@example.com');
  });

  it('becomes ready and signed out even if restoring the session fails', async () => {
    const { auth } = setup(new Error('storage'));

    await auth.ready;

    expect(auth.isSignedIn()).toBe(false);
  });

  it('signs in and exposes the session', async () => {
    const { api, auth } = setup();
    api.signIn.mockResolvedValue({ ok: true, session: SESSION });

    const result = await auth.signIn('staff@example.com', 'secret');

    expect(result).toEqual({ ok: true });
    expect(api.signIn).toHaveBeenCalledWith('staff@example.com', 'secret');
    expect(auth.session()?.accessToken).toBe('token-1');
  });

  it('reports why sign-in failed and stays signed out', async () => {
    const { api, auth } = setup();
    api.signIn.mockResolvedValue({ ok: false, reason: 'invalid-credentials' });

    const result = await auth.signIn('staff@example.com', 'wrong');

    expect(result).toEqual({ ok: false, reason: 'invalid-credentials' });
    expect(auth.isSignedIn()).toBe(false);
  });

  it('signs out and clears the session', async () => {
    const { api, auth } = setup(SESSION);
    await auth.ready;

    await auth.signOut();

    expect(api.signOut).toHaveBeenCalled();
    expect(auth.isSignedIn()).toBe(false);
  });

  it('clears the session even if the sign-out request fails', async () => {
    const { api, auth } = setup(SESSION);
    await auth.ready;
    api.signOut.mockRejectedValue(new Error('network'));

    await expect(auth.signOut()).rejects.toThrow('network');

    expect(auth.isSignedIn()).toBe(false);
  });

  it('follows session changes pushed by the client, such as a token refresh', async () => {
    const { auth, emit } = setup(SESSION);
    await auth.ready;

    emit({ accessToken: 'token-2', email: 'staff@example.com' });
    expect(auth.session()?.accessToken).toBe('token-2');

    emit(null);
    expect(auth.isSignedIn()).toBe(false);
  });
});
