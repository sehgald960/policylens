import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { ENVIRONMENT } from '../core/env';
import { supabaseHeaders } from '../core/supabase-headers';
import { ReviewDecision, Summary, SummaryFields } from './review.models';
import { ReviewsApi } from './reviews-api';

const SUMMARY_COLUMNS =
  'id,policy_id,insurer,policy_type,sum_insured,waiting_period,exclusions,claim_deadline,status,created_at';

@Injectable({ providedIn: 'root' })
export class SupabaseReviewsApi implements ReviewsApi {
  readonly #http = inject(HttpClient);
  readonly #env = inject(ENVIRONMENT);
  readonly #auth = inject(AuthService);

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
    const reviewer = this.#auth.email();
    if (!reviewer) {
      throw new Error('A review can only be submitted by a signed-in user.');
    }
    const headers = { ...supabaseHeaders(this.#env), Prefer: 'return=minimal' };

    await firstValueFrom(
      this.#http.post(
        `${this.#base}/reviews`,
        { summary_id: summaryId, reviewer, decision },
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
