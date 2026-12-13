import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { App } from './app';
import { AUTH_API, AuthApi, AuthSession } from './auth/auth-api';
import { AuthService } from './auth/auth.service';

const SESSION: AuthSession = { accessToken: 't', email: 'staff@example.com' };

async function setup(session: AuthSession | null) {
  const api = {
    getSession: vi.fn<AuthApi['getSession']>().mockResolvedValue(session),
    signIn: vi.fn<AuthApi['signIn']>(),
    signOut: vi.fn<AuthApi['signOut']>().mockResolvedValue(undefined),
    onChange: vi.fn<AuthApi['onChange']>(),
  };
  TestBed.configureTestingModule({
    imports: [App],
    providers: [provideRouter([]), { provide: AUTH_API, useValue: api }],
  });
  await TestBed.inject(AuthService).ready;
  const navigate = vi
    .spyOn(TestBed.inject(Router), 'navigateByUrl')
    .mockResolvedValue(true);
  const fixture = TestBed.createComponent(App);
  fixture.detectChanges();
  return { api, navigate, fixture, el: fixture.nativeElement as HTMLElement };
}

describe('App', () => {
  it('shows only the title when signed out', async () => {
    const { el } = await setup(null);

    expect(el.querySelector('h1')?.textContent).toContain('PolicyLens Console');
    expect(el.querySelector('nav')).toBeNull();
    expect(el.textContent).not.toContain('Sign out');
  });

  it('shows the links, the user email and Sign out when signed in', async () => {
    const { el } = await setup(SESSION);

    expect(el.querySelector('nav')?.textContent).toContain('Reviews');
    expect(el.textContent).toContain('staff@example.com');
    expect(el.textContent).toContain('Sign out');
  });

  it('signs out and goes to the sign-in page', async () => {
    const { api, navigate, fixture, el } = await setup(SESSION);

    Array.from(el.querySelectorAll('button'))
      .find((b) => b.textContent?.trim() === 'Sign out')
      ?.click();

    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('/sign-in'));
    expect(api.signOut).toHaveBeenCalled();
    fixture.detectChanges();
    expect(el.querySelector('nav')).toBeNull();
  });

  it('still goes to sign-in when the sign-out request fails', async () => {
    const { api, navigate, el } = await setup(SESSION);
    api.signOut.mockRejectedValue(new Error('offline'));

    Array.from(el.querySelectorAll('button'))
      .find((b) => b.textContent?.trim() === 'Sign out')
      ?.click();

    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('/sign-in'));
  });
});
