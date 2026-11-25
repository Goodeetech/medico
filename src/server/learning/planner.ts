/**
 * Daily planner (docs/ARCHITECTURE.md §3.7, simplified). Pure: no I/O.
 * Reviews first (they protect what you already know), then lesson parts chosen by priority,
 * never more than MAX_TOPICS_PER_DAY different topics so the day stays focused.
 */
import { MaxHeap } from "./heap";

export const MINUTES_PER_PART = 7;
export const MINUTES_PER_REVIEW = 0.5;
export const MAX_REVIEW_SHARE = 0.5;
export const MAX_TOPICS_PER_DAY = 2;

export type PostingWeightInput = { subjectSlug: string; isMajor: boolean; status: "completed" | "current" | "upcoming" | null };
export type ExamInput = { subjectSlug: string | null; daysLeft: number };
export type LessonInput = { slug: string; title: string; subjectSlug: string; subjectName: string; total: number; passed: number };

export type PlanItem =
  | { kind: "review"; title: string; minutes: number; href: string; count: number }
  | { kind: "check"; title: string; minutes: number; href: string }
  | { kind: "lesson"; title: string; minutes: number; href: string; parts: number; subjectName: string; reason: string };

/** How much a subject matters right now (§3.7 posting_w). */
export function subjectWeight(subjectSlug: string, postings: PostingWeightInput[]): number {
  const mine = postings.filter((p) => p.subjectSlug === subjectSlug);
  if (mine.some((p) => p.status === "current")) return 1.0;
  const major = mine.some((p) => p.isMajor);
  if (major && !mine.every((p) => p.status === "completed")) return 0.9; // final postings still ahead (Final MB follows them)
  if (mine.length > 0 && mine.every((p) => p.status === "completed")) return 0.3;
  return major ? 0.9 : 0.4;
}

/** Exams raise priority as they approach; an exam with no subject (e.g. Final MB) boosts everything. */
export function examBoost(subjectSlug: string, exams: ExamInput[]): number {
  let boost = 1;
  for (const e of exams) {
    if (e.daysLeft < 0) continue;
    if (e.subjectSlug === null || e.subjectSlug === subjectSlug) boost = Math.max(boost, 1 + 2 * Math.exp(-e.daysLeft / 14));
  }
  return boost;
}

function reasonFor(l: LessonInput, weight: number, boost: number): string {
  if (boost > 1.5) return "Exam coming up";
  if (l.passed > 0) return "Finish what you started";
  if (weight >= 1) return "Your current posting";
  if (weight >= 0.9) return "Final posting ahead";
  return "Keep it fresh";
}

export const MINUTES_PER_CHECK = 3;
export const MAX_CHECKS_PER_DAY = 3;

export function buildDailyPlan(input: {
  minutes: number;
  dueCount: number;
  lessons: LessonInput[];
  postings: PostingWeightInput[];
  exams: ExamInput[];
  /** 24-hour checks that are due (each takes about 3 minutes and turns a lesson into "learned"). */
  checks?: { title: string; href: string }[];
}): { items: PlanItem[]; plannedMinutes: number } {
  const items: PlanItem[] = [];
  let left = Math.max(5, input.minutes);

  // 0. Due 24-hour checks come first: short, and they decide whether a lesson has stuck.
  for (const c of (input.checks ?? []).slice(0, MAX_CHECKS_PER_DAY)) {
    items.push({ kind: "check", title: `24-hour check: ${c.title}`, minutes: MINUTES_PER_CHECK, href: c.href });
    left -= MINUTES_PER_CHECK;
  }
  left = Math.max(left, MINUTES_PER_PART);

  // 1. Reviews first, capped so new learning still happens.
  if (input.dueCount > 0) {
    const reviewMinutes = Math.min(Math.ceil(input.dueCount * MINUTES_PER_REVIEW), Math.floor(left * MAX_REVIEW_SHARE)) || 2;
    const count = Math.min(input.dueCount, Math.max(1, Math.floor(reviewMinutes / MINUTES_PER_REVIEW)));
    items.push({ kind: "review", title: `Review ${count} due ${count === 1 ? "card" : "cards"}`, minutes: reviewMinutes, href: "/round", count });
    left -= reviewMinutes;
  }

  // 2. Lesson parts by priority (max-heap), at most MAX_TOPICS_PER_DAY topics.
  const open = input.lessons.filter((l) => l.passed < l.total);
  const scored = open.map((l) => {
    const weight = subjectWeight(l.subjectSlug, input.postings);
    const boost = examBoost(l.subjectSlug, input.exams);
    const started = l.passed > 0 ? 1.25 : 1; // finishing a topic beats opening another
    return { l, score: weight * boost * started, reason: reasonFor(l, weight, boost) };
  });
  const heap = new MaxHeap(scored, (s) => s.score);
  const parts = new Map<string, { s: (typeof scored)[number]; n: number }>();
  while (heap.size > 0 && left >= MINUTES_PER_PART) {
    const s = heap.pop()!;
    const already = parts.get(s.l.slug);
    if (!already && parts.size >= MAX_TOPICS_PER_DAY) continue;
    const remaining = s.l.total - s.l.passed - (already?.n ?? 0);
    if (remaining <= 0) continue;
    parts.set(s.l.slug, { s, n: (already?.n ?? 0) + 1 });
    left -= MINUTES_PER_PART;
    // Re-queue with a small decay so a second topic can interleave.
    heap.push({ ...s, score: s.score * 0.8 });
  }
  for (const { s, n } of parts.values()) {
    const first = s.l.passed + 1;
    const range = n === 1 ? `part ${first}` : `parts ${first}–${first + n - 1}`;
    items.push({
      kind: "lesson",
      title: `${s.l.title}: ${range}`,
      minutes: n * MINUTES_PER_PART,
      href: `/study/${s.l.slug}`,
      parts: n,
      subjectName: s.l.subjectName,
      reason: s.reason,
    });
  }

  return { items, plannedMinutes: items.reduce((m, i) => m + i.minutes, 0) };
}
