/**
 * Weekly mixed exam (docs/ARCHITECTURE.md §9, phase 6). Pure: selection, timing and scoring.
 * The paper mixes every topic studied so far, leans towards the weakest, includes clinical cases,
 * and never asks two questions on the same topic back to back (interleaving).
 */
import { addDays } from "./motivation";

export const EXAM_SIZE = 20;
/** A smaller paper than this isn't a meaningful mixed exam: the student is asked to study more first. */
export const MIN_EXAM_SIZE = 10;
export const SECONDS_PER_QUESTION = 60;
/** Answers arriving this long after the clock ran out still count (slow mobile networks). */
export const GRACE_SECONDS = 30;
/** Share of the paper that should be clinical (tier 3) questions when the pool allows. */
export const CASE_SHARE = 0.2;

export type ExamCandidate = {
  id: string;
  topicId: string;
  tier: 1 | 2 | 3;
  /** Current chance of recall from spaced repetition, or null if the item isn't in reviews yet. */
  recall: number | null;
};

/** Monday (ISO yyyy-mm-dd) of the week containing `today`. */
export function weekStartFor(today: string): string {
  const dow = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
  return addDays(today, -dow);
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stable numeric seed from a string (e.g. user id + week). */
export function seedFrom(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Choose and order the paper. Topics get a share of questions proportional to their weakness
 * (1 − mean recall, unknown counts as 0.5, plus a floor so strong topics still appear); within a
 * topic the least-recalled questions come first; about a fifth are clinical cases when available;
 * the final order interleaves topics.
 */
export function selectExamQuestions(pool: ExamCandidate[], seed: number, size = EXAM_SIZE): string[] {
  const n = Math.min(size, pool.length);
  if (n === 0) return [];
  const rand = mulberry32(seed);

  // Group by topic; inside a topic: weakest first, ties broken randomly.
  const byTopic = new Map<string, (ExamCandidate & { k: number })[]>();
  for (const c of pool) {
    const list = byTopic.get(c.topicId) ?? [];
    list.push({ ...c, k: rand() });
    byTopic.set(c.topicId, list);
  }
  for (const list of byTopic.values()) list.sort((a, b) => (a.recall ?? 0.5) - (b.recall ?? 0.5) || a.k - b.k);

  // Quotas by weakness (largest remainder), each capped by what the topic has.
  const topics = [...byTopic.entries()].map(([topicId, list]) => {
    const mean = list.reduce((s, c) => s + (c.recall ?? 0.5), 0) / list.length;
    return { topicId, list, weight: 1 - mean + 0.25, quota: 0 };
  });
  let left = n;
  while (left > 0) {
    const open = topics.filter((t) => t.quota < t.list.length);
    if (open.length === 0) break;
    const totalW = open.reduce((s, t) => s + t.weight, 0);
    const shares = open.map((t) => ({ t, exact: (left * t.weight) / totalW }));
    let given = 0;
    for (const s of shares) {
      const add = Math.min(Math.floor(s.exact), s.t.list.length - s.t.quota);
      s.t.quota += add;
      given += add;
    }
    // Hand out the remainder one at a time, largest fractional part first.
    const rest = shares.sort((a, b) => b.exact - Math.floor(b.exact) - (a.exact - Math.floor(a.exact)) || b.t.weight - a.t.weight);
    for (const s of rest) {
      if (given >= left) break;
      if (s.t.quota < s.t.list.length) {
        s.t.quota++;
        given++;
      }
    }
    left -= given;
    if (given === 0) break;
  }

  const chosen = new Map(topics.map((t) => [t.topicId, t.list.slice(0, t.quota)]));

  // Make sure clinical cases are represented: swap the last non-case pick of a topic for an unused case.
  const wantCases = Math.min(Math.round(n * CASE_SHARE), pool.filter((c) => c.tier === 3).length);
  let cases = [...chosen.values()].flat().filter((c) => c.tier === 3).length;
  for (const t of topics) {
    if (cases >= wantCases) break;
    const picked = chosen.get(t.topicId)!;
    const spare = t.list.slice(t.quota).find((c) => c.tier === 3);
    const swapAt = picked.map((c) => c.tier).lastIndexOf(1);
    if (spare && swapAt >= 0) {
      picked[swapAt] = spare;
      cases++;
    }
  }

  // Interleave: always take from the topic with the most left that isn't the one just used.
  const queues = [...chosen.entries()].map(([topicId, list]) => ({ topicId, list: [...list] }));
  const order: string[] = [];
  let last: string | null = null;
  while (order.length < n) {
    const candidates = queues.filter((q) => q.list.length > 0).sort((a, b) => b.list.length - a.list.length);
    if (candidates.length === 0) break;
    const q = candidates.find((c) => c.topicId !== last) ?? candidates[0];
    order.push(q.list.shift()!.id);
    last = q.topicId;
  }
  return order;
}

export type ExamScore = { correct: number; total: number; score: number; breakdown: { topic: string; correct: number; total: number }[] };

/** Unanswered questions count as wrong. Breakdown is weakest topic first. */
export function scoreExam(items: { topic: string; correct: boolean | null }[]): ExamScore {
  const by = new Map<string, { correct: number; total: number }>();
  for (const it of items) {
    const b = by.get(it.topic) ?? { correct: 0, total: 0 };
    b.total++;
    if (it.correct) b.correct++;
    by.set(it.topic, b);
  }
  const correct = items.filter((i) => i.correct).length;
  const breakdown = [...by.entries()]
    .map(([topic, b]) => ({ topic, ...b }))
    .sort((a, b) => a.correct / a.total - b.correct / b.total || b.total - a.total || a.topic.localeCompare(b.topic));
  return { correct, total: items.length, score: items.length ? correct / items.length : 0, breakdown };
}
