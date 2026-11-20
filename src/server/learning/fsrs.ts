/**
 * FSRS scheduling (ts-fsrs 6, FSRS-7 model). Pure: no I/O.
 * Config per docs/ARCHITECTURE.md §3.2. `allowModelOverride: false` keeps the explicit
 * learning steps (1m, 10m) so a new card comes back within the session before graduating.
 *
 * ts-fsrs types its scheduler as a union over model versions, which can't express "this card
 * has FSRS-7 fields". We therefore narrow it to the small interface MEDICO uses; the behaviour
 * is pinned by tests/unit/learning-engine.test.ts.
 */
import { DefaultScheduler, Rating } from "ts-fsrs";

export const FSRS_CONFIG = {
  desiredRetention: 0.9,
  enableShortTerm: true,
  learningSteps: ["1m", "10m"],
  relearningSteps: ["10m"],
  enableFuzz: true,
  /** Intervals beyond ~6 months are useless before finals. */
  maximumInterval: 180,
  allowModelOverride: false,
} as const;

/** 1 Again · 2 Hard · 3 Good · 4 Easy */
export type Grade = 1 | 2 | 3 | 4;

/** The scheduler's card (extra model fields such as `stabilityFast` are carried through untouched). */
export type FsrsCard = {
  readonly state: number;
  readonly dueAt: Date;
  readonly lastReviewAt: Date | null;
  readonly stability: number;
  readonly difficulty: number;
  readonly reps: number;
  readonly lapses: number;
  readonly [field: string]: unknown;
};

type Scheduler = {
  newCard(opts: { now: Date }): FsrsCard;
  review(opts: { card: FsrsCard; grade: number; now: Date }): { card: FsrsCard; revlog: Record<string, unknown> };
  chrono: { difference(from: Date, to: Date): number };
  model: { forgettingCurve(card: FsrsCard, elapsedDays: number): number };
};

let schedulerPromise: Promise<Scheduler> | null = null;
/** One scheduler per process; it is stateless between calls. */
export function getScheduler(): Promise<Scheduler> {
  schedulerPromise ??= DefaultScheduler(FSRS_CONFIG as Parameters<typeof DefaultScheduler>[0]) as unknown as Promise<Scheduler>;
  return schedulerPromise;
}

const GRADE_TO_RATING = { 1: Rating.Again, 2: Rating.Hard, 3: Rating.Good, 4: Rating.Easy } as const;

export async function newCard(now: Date): Promise<FsrsCard> {
  return (await getScheduler()).newCard({ now });
}

export async function reviewCard(card: FsrsCard, grade: Grade, now: Date) {
  return (await getScheduler()).review({ card, grade: GRADE_TO_RATING[grade], now });
}

/** Probability of recall at `at` (0–1). A never-reviewed card has no memory to recall: 0. */
export async function retrievability(card: FsrsCard, at: Date): Promise<number> {
  if (!card.lastReviewAt) return 0;
  const scheduler = await getScheduler();
  const elapsed = Math.max(0, scheduler.chrono.difference(new Date(card.lastReviewAt), at));
  return scheduler.model.forgettingCurve(card, elapsed);
}

/** JSON (jsonb) → scheduler card: revive the date fields the scheduler validates. */
export function reviveCard(json: unknown): FsrsCard {
  const c = json as Record<string, unknown>;
  return {
    ...c,
    dueAt: new Date(c.dueAt as string),
    lastReviewAt: c.lastReviewAt ? new Date(c.lastReviewAt as string) : null,
  } as FsrsCard;
}

/** The indexed columns mirrored from the card (review_states). */
export function cardColumns(card: FsrsCard) {
  return {
    state: card.state,
    due: new Date(card.dueAt),
    stability: card.stability,
    difficulty: card.difficulty,
    reps: card.reps,
    lapses: card.lapses,
    lastReview: card.lastReviewAt ? new Date(card.lastReviewAt) : null,
  };
}
