import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { readableMessage } from '../core/readable-http-error';
import { PoliciesService } from './policies.service';

@Component({
  selector: 'app-policies-page',
  imports: [DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './policies-page.html',
  styleUrl: './policies-page.scss',
})
export class PoliciesPage {
  protected readonly policies = inject(PoliciesService).listPolicies;
  protected readonly reason = computed(() =>
    readableMessage(this.policies.error(), 'Check your connection and try again.'),
  );
}
