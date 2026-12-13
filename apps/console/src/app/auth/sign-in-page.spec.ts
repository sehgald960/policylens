import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { AUTH_API, AuthApi } from './auth-api';
import { SignInPage } from './sign-in-page';

function setup(returnUrl?: string) {
  const api = {
    getSession: vi.fn<AuthApi['getSession']>().mockResolvedValue(null),
    signIn: vi.fn<AuthApi['signIn']>().mockResolvedValue({
      ok: true,
      session: { accessToken: 't', email: 'staff@example.com' },
    }),
    signOut: vi.fn<AuthApi['signOut']>().mockResolvedValue(undefined),
    onChange: vi.fn<AuthApi['onChange']>(),
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AUTH_API, useValue: api },
      {
        provide: ActivatedRoute,
        useValue: {
          snapshot: {
            queryParamMap: convertToParamMap(returnUrl ? { returnUrl } : {}),
          },
        },
      },
    ],
  });
  const navigate = vi
    .spyOn(TestBed.inject(Router), 'navigateByUrl')
    .mockResolvedValue(true);
  const fixture = TestBed.createComponent(SignInPage);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  return { api, navigate, fixture, el };
}

function field(el: HTMLElement, id: string): HTMLInputElement {
  const found = el.querySelector<HTMLInputElement>(`#${id}`);
  if (!found) {
    throw new Error(`No field #${id}`);
  }
  return found;
}

function fill(el: HTMLElement, email: string, password: string) {
  for (const [id, value] of [
    ['email', email],
    ['password', password],
  ]) {
    const input = field(el, id);
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
  }
}

function submitButton(el: HTMLElement) {
  return el.querySelector<HTMLButtonElement>('button[type="submit"]')!;
}

async function untilText(
  fixture: { detectChanges(): void },
  el: HTMLElement,
  text: string,
) {
  await vi.waitFor(() => {
    fixture.detectChanges();
    expect(el.textContent).toContain(text);
  });
}

describe('SignInPage', () => {
  it('asks for both fields and does not call the server when they are empty', () => {
    const { api, fixture, el } = setup();

    submitButton(el).click();
    fixture.detectChanges();

    expect(api.signIn).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Enter your email address.');
    expect(el.textContent).toContain('Enter your password.');
  });

  it('rejects an email that is not an email', () => {
    const { api, fixture, el } = setup();
    fill(el, 'not-an-email', 'secret');

    submitButton(el).click();
    fixture.detectChanges();

    expect(api.signIn).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Enter a valid email address.');
  });

  it('goes to /policies after signing in', async () => {
    const { api, navigate, el } = setup();
    fill(el, 'staff@example.com', 'secret');

    submitButton(el).click();

    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('/policies'));
    expect(api.signIn).toHaveBeenCalledWith('staff@example.com', 'secret');
  });

  it('returns to the page the visitor was heading to', async () => {
    const { navigate, el } = setup('/reviews');
    fill(el, 'staff@example.com', 'secret');

    submitButton(el).click();

    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('/reviews'));
  });

  it.each(['//evil.com', 'https://evil.com', '/\\evil.com', 'reviews'])(
    'ignores an unsafe return address: %s',
    async (unsafe) => {
      const { navigate, el } = setup(unsafe);
      fill(el, 'staff@example.com', 'secret');

      submitButton(el).click();

      await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('/policies'));
    },
  );

  it('shows a clear message and stays put when the password is wrong', async () => {
    const { api, navigate, fixture, el } = setup();
    api.signIn.mockResolvedValue({ ok: false, reason: 'invalid-credentials' });
    fill(el, 'staff@example.com', 'wrong');

    submitButton(el).click();

    await untilText(fixture, el, 'Incorrect email or password.');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('tells the user when the server cannot be reached', async () => {
    const { api, fixture, el } = setup();
    api.signIn.mockResolvedValue({ ok: false, reason: 'network' });
    fill(el, 'staff@example.com', 'secret');

    submitButton(el).click();

    await untilText(fixture, el, 'Could not reach the server.');
  });

  it('disables the button while signing in', () => {
    const { api, fixture, el } = setup();
    api.signIn.mockReturnValue(new Promise(() => undefined));
    fill(el, 'staff@example.com', 'secret');

    submitButton(el).click();
    fixture.detectChanges();

    expect(submitButton(el).disabled).toBe(true);
    expect(el.textContent).toContain('Signing in…');
  });
});
