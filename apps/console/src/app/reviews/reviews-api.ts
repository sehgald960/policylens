import { InjectionToken } from '@angular/core';
import { ReviewDecision, Summary, SummaryFields } from './review.models';

export interface ReviewsApi {
  list(): Promise<Summary[]>;
  submit(
    summaryId: string,
    decision: ReviewDecision,
    fields?: SummaryFields,
  ): Promise<void>;
}

export const REVIEWS_API = new InjectionToken<ReviewsApi>('REVIEWS_API');
