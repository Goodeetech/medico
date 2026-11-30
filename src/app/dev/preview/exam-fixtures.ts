/** Weekly exam sample data for the dev design preview (built from the sample lessons). */
import type { ExamResultData } from "@/components/exam/exam-result-view";
import { SAMPLE_LESSONS } from "@/server/content/sample-lessons";
import type { WeeklyExamStatus } from "@/server/repos/weekly-exam";

const all = SAMPLE_LESSONS.flatMap((l) => l.sections.flatMap((s) => s.checkpoint.map((q) => ({ q, topic: l.topicSlug.replace(/-/g, " ") }))));
const picked = all.slice(0, 20);

export const paper = picked.map(({ q }, i) => ({
  id: `00000000-0000-0000-0000-${String(i).padStart(12, "0")}`,
  tier: q.tier,
  stem: q.stem,
  options: q.options.map((o, k) => ({ id: `opt-${i}-${k}`, text: o.text })),
}));

export const result: ExamResultData = {
  examId: "preview",
  weekStart: "2026-11-30",
  correct: 14,
  total: picked.length,
  score: 14 / picked.length,
  minutesUsed: 17,
  breakdown: [
    { topic: "Acute kidney injury", correct: 3, total: 6 },
    { topic: "Appendicitis", correct: 5, total: 7 },
    { topic: "Heart failure", correct: 6, total: 7 },
  ],
  questions: picked.map(({ q, topic }, i) => {
    const right = q.options.findIndex((o) => o.correct);
    const chosenIndex = i % 3 === 0 ? (right + 1) % q.options.length : right;
    return {
      id: `q-${i}`,
      stem: q.stem,
      tier: q.tier,
      topic,
      explanation: q.explanation,
      chosen: i === 4 ? null : `opt-${i}-${chosenIndex}`,
      options: q.options.map((o, k) => ({ id: `opt-${i}-${k}`, text: o.text, isCorrect: Boolean(o.correct) })),
    };
  }),
};

export const cardStates: WeeklyExamStatus[] = [
  { state: "available", size: 20, minutes: 20 },
  { state: "in_progress", examId: "x", secondsLeft: 640 },
  { state: "done", examId: "x", score: 0.7, correct: 14, total: 20, nextWeek: "2026-12-07" },
  { state: "locked", studied: 6, needed: 10 },
];
