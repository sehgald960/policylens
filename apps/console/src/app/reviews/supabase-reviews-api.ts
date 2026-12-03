import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ENVIRONMENT } from '../core/env';
import { supabaseHeaders } from '../core/supabase-headers';
import { ReviewDecision, Summary, SummaryFields } from './review.models';
import { ReviewsApi } from './reviews-api';

const REVIEWER = 'console-staff';

const SUMMARY_COLUMNS =
  'id,policy_id,insurer,policy_type,sum_insured,waiting_period,exclusions,claim_deadline,status,created_at';

@Injectable({ providedIn: 'root' })
export class SupabaseReviewsApi implements ReviewsApi {
  readonly #http = inject(HttpClient);
  readonly #env = inject(ENVIRONMENT);

  get #base(): string {
    return `${this.#env.supabaseUrl}/rest/v1`;
  }

  list(): Promise<Summary[]> {
    return firstValueFrom(
      this.#http.get<Summary[]>(`${this.#base}/summaries`, {
        headers: supabaseHeaders(this.#env),
        params: { select: SUMMARY_COLUMNS, order: 'created_at.desc,id.asc' },
      }),
    );
  }

  async submit(
    summaryId: string,
    decision: ReviewDecision,
    fields?: SummaryFields,
  ): Promise<void> {
    const headers = { ...supabaseHeaders(this.#env), Prefer: 'return=minimal' };

    await firstValueFrom(
      this.#http.post(
        `${this.#base}/reviews`,
        { summary_id: summaryId, reviewer: REVIEWER, decision },
        { headers },
      ),
    );

    await firstValueFrom(
      this.#http.patch(
        `${this.#base}/summaries`,
        { ...fields, status: decision },
        { headers, params: { id: `eq.${summaryId}` } },
      ),
    );
  }
}
