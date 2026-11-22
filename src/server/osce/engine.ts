/**
 * OSCE scoring (pure). Steps performed + sequence quality + examiner questions + global rating.
 */
import type { OsceStation } from "./types";

/**
 * Length of the longest strictly increasing subsequence, O(n log n) (patience sorting).
 * Used to score order: the steps you did in the right relative order, forgiving one step done early.
 */
export function longestIncreasingSubsequence(xs: number[]): number {
  const tails: number[] = [];
  for (const x of xs) {
    let lo = 0;
    let hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (tails[mid] < x) lo = mid + 1;
      else hi = mid;
    }
    tails[lo] = x;
  }
  return tails.length;
}

/** 0–1: fraction of performed steps that sit in the ideal relative order. */
export function sequenceScore(station: OsceStation, performedInOrder: string[]): number {
  const orderOf = new Map(station.steps.map((s) => [s.key, s.order]));
  const seq = performedInOrder.map((k) => orderOf.get(k)).filter((x): x is number => x !== undefined);
  if (seq.length < 2) return seq.length;
  return longestIncreasingSubsequence(seq) / seq.length;
}

export const WEIGHTS = { steps: 0.6, sequence: 0.1, questions: 0.2, global: 0.1 } as const;
export const CRITICAL_CAP = 0.5;

export function scoreAttempt(
  station: OsceStation,
  performed: string[],
  questionAwards: ReadonlyMap<string, boolean>,
  globalRating: number,
) {
  const done = new Set(performed);
  const stepTotal = station.steps.reduce((s, x) => s + x.weight, 0);
  const stepGot = station.steps.reduce((s, x) => s + (done.has(x.key) ? x.weight : 0), 0);
  const qTotal = station.examinerQuestions.reduce((s, q) => s + q.weight, 0);
  const qGot = station.examinerQuestions.reduce((s, q) => s + (questionAwards.get(q.id) ? q.weight : 0), 0);
  const parts = {
    steps: stepTotal ? stepGot / stepTotal : 0,
    sequence: sequenceScore(station, performed),
    questions: qTotal ? qGot / qTotal : 0,
    global: Math.min(5, Math.max(1, globalRating)) / 5,
  };
  const raw = parts.steps * WEIGHTS.steps + parts.sequence * WEIGHTS.sequence + parts.questions * WEIGHTS.questions + parts.global * WEIGHTS.global;
  const missedCritical = station.steps.filter((s) => s.critical && !done.has(s.key));
  return { score: missedCritical.length ? Math.min(raw, CRITICAL_CAP) : raw, raw, parts, missedCritical };
}

export function validateStation(st: OsceStation): string[] {
  const problems: string[] = [];
  const keys = new Set<string>();
  for (const s of st.steps) {
    if (keys.has(s.key)) problems.push(`duplicate step ${s.key}`);
    keys.add(s.key);
    if (!/^[a-z0-9_]+$/.test(s.key)) problems.push(`bad step key ${s.key}`);
    if (s.weight <= 0) problems.push(`bad weight ${s.key}`);
  }
  const orders = st.steps.map((s) => s.order);
  if (new Set(orders).size !== orders.length) problems.push("step orders must be unique");
  if (!st.steps.some((s) => s.critical)) problems.push("no critical step");
  if (st.examinerQuestions.length === 0) problems.push("no examiner questions");
  return problems;
}
