import { computed, inject } from '@angular/core';
import {
  patchState,
  signalStore,
  withComputed,
  withMethods,
  withState,
} from '@ngrx/signals';
import { ReviewDecision, Summary, SummaryFields } from './review.models';
import { REVIEWS_API } from './reviews-api';

type LoadStatus = 'idle' | 'loading' | 'loaded' | 'error';

interface ReviewsState {
  items: Summary[];
  selectedId: string | null;
  loadStatus: LoadStatus;
  submitting: boolean;
  submitError: string | null;
}

const initialState: ReviewsState = {
  items: [],
  selectedId: null,
  loadStatus: 'idle',
  submitting: false,
  submitError: null,
};

export const ReviewsStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed(({ items, selectedId }) => ({
    queue: computed(() => items().filter((s) => s.status === 'unverified')),
    selected: computed(
      () => items().find((s) => s.id === selectedId()) ?? null,
    ),
  })),
  withComputed(({ queue }) => ({
    pendingCount: computed(() => queue().length),
  })),
  withMethods((store, api = inject(REVIEWS_API)) => ({
    async load(): Promise<void> {
      patchState(store, { loadStatus: 'loading' });
      try {
        const items = await api.list();
        patchState(store, { items, loadStatus: 'loaded' });
      } catch {
        patchState(store, { loadStatus: 'error' });
      }
    },

    select(id: string | null): void {
      patchState(store, { selectedId: id, submitError: null });
    },

    async applyDecision(
      decision: ReviewDecision,
      fields?: SummaryFields,
    ): Promise<void> {
      const selected = store.selected();
      if (!selected || store.submitting()) {
        return;
      }
      patchState(store, { submitting: true, submitError: null });
      try {
        await api.submit(selected.id, decision, fields);
        patchState(store, {
          items: store
            .items()
            .map((s) =>
              s.id === selected.id ? { ...s, ...fields, status: decision } : s,
            ),
          selectedId: null,
          submitting: false,
        });
      } catch {
        patchState(store, {
          submitting: false,
          submitError: 'Could not save your decision. Please try again.',
        });
      }
    },
  })),
);
