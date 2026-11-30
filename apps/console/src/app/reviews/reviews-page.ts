import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ReviewsStore } from './reviews.store';

@Component({
  selector: 'app-reviews-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reviews-page.html',
  styleUrl: './reviews-page.scss',
})
export class ReviewsPage {
  protected readonly store = inject(ReviewsStore);

  constructor() {
    void this.store.load();
  }
}
