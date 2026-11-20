/**
 * Turning an answer into an FSRS grade (docs/ARCHITECTURE.md §3.3). Pure.
 * Confidence is captured BEFORE the answer is revealed: 1 guess · 2 unsure · 3 sure.
 */
import type { Grade } from "./fsrs";

export type Confidence = 1 | 2 | 3;

export type AnswerOutcome = {
  correct: boolean;
  /** "partial" from free-text grading maps to Hard. */
  partial?: boolean;
  confidence?: Confidence;
  responseMs?: number;
  /** Typical response time for this item; used to spot slow (effortful) recall. */
  medianMs?: number;
  /** Lapses in the item's last 3 reviews. */
  recentLapses?: number;
};

export function gradeForAnswer(o: AnswerOutcome): Grade {
  if (!o.correct) return o.partial ? 2 : 1;
  const slow = o.responseMs !== undefined && o.medianMs !== undefined && o.responseMs > 2 * o.medianMs;
  if (o.confidence === 1 || slow) return 2;
  const fast = o.responseMs !== undefined && o.medianMs !== undefined && o.responseMs < 0.6 * o.medianMs;
  if (o.confidence === 3 && fast && (o.recentLapses ?? 0) === 0) return 4;
  return 3;
}

/** Calibration bucket used in analytics: was the learner sure and wrong? */
export function isOverconfidentMiss(o: AnswerOutcome): boolean {
  return !o.correct && o.confidence === 3;
}
