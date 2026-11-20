/**
 * Pure helpers for the Home dashboard (no I/O — unit-tested).
 * The full planner (docs/ARCHITECTURE.md §3.7) arrives in Phase 2; these are the inputs it needs.
 */
import { daysBetween } from "@/lib/utils";

export type PostingInput = {
  postingName: string;
  subjectName: string;
  isMajor: boolean;
  status: "completed" | "current" | "upcoming" | null;
  startDate: string | null;
  endDate: string | null;
};
export type ExamInput = { title: string; examDate: string; subjectName: string | null };

export type SetupStep = { key: "profile" | "postings" | "exams"; label: string; done: boolean };

export function setupChecklist(input: {
  displayName: string | null;
  postings: PostingInput[];
  exams: ExamInput[];
}): SetupStep[] {
  return [
    { key: "profile", label: "Tell MEDICO your name and daily study time", done: Boolean(input.displayName) },
    {
      key: "postings",
      label: "Mark your current, completed and upcoming postings",
      done: input.postings.some((p) => p.status === "current"),
    },
    { key: "exams", label: "Add your upcoming exam dates", done: input.exams.length > 0 },
  ];
}

export function currentPostings(postings: PostingInput[]): PostingInput[] {
  return postings.filter((p) => p.status === "current");
}

/** Next exam on or after today, with days remaining. */
export function nextExam(exams: ExamInput[], today: Date): (ExamInput & { daysLeft: number }) | null {
  const upcoming = exams
    .map((e) => ({ ...e, daysLeft: daysBetween(today, new Date(`${e.examDate}T00:00:00Z`)) }))
    .filter((e) => e.daysLeft >= 0)
    .sort((a, b) => a.daysLeft - b.daysLeft);
  return upcoming[0] ?? null;
}

/** Fraction of a posting elapsed (0–1), or null without both dates. */
export function postingProgress(p: PostingInput, today: Date): number | null {
  if (!p.startDate || !p.endDate) return null;
  const start = new Date(`${p.startDate}T00:00:00Z`);
  const end = new Date(`${p.endDate}T00:00:00Z`);
  const total = daysBetween(start, end);
  if (total <= 0) return null;
  return Math.max(0, Math.min(1, daysBetween(start, today) / total));
}
