import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { AuthService } from './auth/auth.service';

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly auth = inject(AuthService);
  readonly #router = inject(Router);

  protected async signOut(): Promise<void> {
    try {
      await this.auth.signOut();
    } catch {
      // The session is cleared on this device even if the request fails.
    }
    await this.#router.navigateByUrl('/sign-in');
  }
}
