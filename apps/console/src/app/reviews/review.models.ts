export type ReviewDecision = 'confirmed' | 'edited' | 'rejected';

export type SummaryStatus = 'unverified' | ReviewDecision;

export interface SummaryFields {
  insurer: string;
  policy_type: string;
  sum_insured: string;
  waiting_period: string;
  exclusions: string;
  claim_deadline: string;
}

export interface Summary extends SummaryFields {
  id: string;
  policy_id: string;
  status: SummaryStatus;
  created_at: string;
}
