/** Progress tab sample evidence for the dev design preview. */
import type { ProgressData } from "@/server/repos/progress";
import { activityGrid, domainSkills } from "@/server/learning/progress";
import { levelFor } from "@/server/learning/motivation";

const activityDays = Array.from({ length: 70 }, (_, i) => {
  const d = new Date(Date.UTC(2026, 10, 25) - i * 86_400_000).toISOString().slice(0, 10);
  const items = i % 9 === 4 || i % 13 === 7 ? 0 : [8, 14, 30, 55, 22, 3][i % 6];
  return { day: d, items };
});

export const progress: ProgressData = {
  dueChecks: [{ lessonId: "x", title: "Screening", href: "/check/x" }],
  exams: [
    { id: "e2", weekStart: "2026-11-23", score: 0.75, correct: 15, total: 20 },
    { id: "e1", weekStart: "2026-11-16", score: 0.6, correct: 12, total: 20 },
  ],
  stats: { totalXp: 2140, level: levelFor(2140), streak: 12, freezes: 1, todayDone: true, dueCount: 23 },
  memory: { cards: 186, strength: 0.84, slipping: 14 },
  topics: [
    { slug: "acute-kidney-injury", title: "Acute kidney injury", subject: "Medicine", label: "learning", mastery: 0.31, recall: 0.62, understanding: 0.44, application: 0.3, itemsLearned: 9, itemsAvailable: 22, slipping: 5, sectionsPassed: 3, sectionsTotal: 5, explainedBack: false, learned: false },
    { slug: "screening", title: "Screening", subject: "Community Medicine", label: "familiar", mastery: 0.58, recall: 0.81, understanding: 0.66, application: 0.52, itemsLearned: 16, itemsAvailable: 20, slipping: 2, sectionsPassed: 4, sectionsTotal: 4, explainedBack: false, learned: false },
    { slug: "appendicitis", title: "Acute appendicitis", subject: "Surgery", label: "proficient", mastery: 0.77, recall: 0.86, understanding: 0.79, application: 0.71, itemsLearned: 18, itemsAvailable: 19, slipping: 0, sectionsPassed: 4, sectionsTotal: 4, explainedBack: true, learned: false },
    { slug: "heart-failure", title: "Heart failure", subject: "Medicine", label: "mastered", mastery: 0.88, recall: 0.92, understanding: 0.87, application: 0.85, itemsLearned: 24, itemsAvailable: 24, slipping: 0, sectionsPassed: 5, sectionsTotal: 5, explainedBack: true, learned: true },
  ],
  clinical: {
    cases: 7,
    domains: domainSkills([
      ...Array.from({ length: 7 }, (_, i) => ({ domain: "safety", awarded: i < 3, weight: 2 })),
      ...Array.from({ length: 7 }, (_, i) => ({ domain: "red_flags", awarded: i < 4, weight: 2 })),
      ...Array.from({ length: 10 }, (_, i) => ({ domain: "history", awarded: i < 8, weight: 1 })),
      ...Array.from({ length: 7 }, (_, i) => ({ domain: "management", awarded: i < 5, weight: 3 })),
      ...Array.from({ length: 7 }, (_, i) => ({ domain: "examination", awarded: i < 6, weight: 2 })),
      ...Array.from({ length: 7 }, (_, i) => ({ domain: "communication", awarded: i < 6, weight: 1 })),
      { domain: "professionalism", awarded: true, weight: 1 },
    ]),
    recent: [
      { title: "Sudden weakness and difficulty speaking", score: 0.48, exam: true, at: new Date() },
      { title: "Vomiting and fast breathing in a young woman with diabetes", score: 0.74, exam: false, at: new Date() },
      { title: "Right iliac fossa pain in a young woman", score: 0.86, exam: false, at: new Date() },
    ],
  },
  osce: {
    attempts: 5,
    average: 0.71,
    sequence: 0.83,
    stations: [
      { slug: "thyroid-examination", title: "Thyroid (neck) examination", best: 0.55, attempts: 1 },
      { slug: "abdominal-examination", title: "Abdominal examination", best: 0.74, attempts: 2 },
      { slug: "cardiovascular-examination", title: "Cardiovascular examination", best: 0.82, attempts: 2 },
    ],
  },
  calibration: {
    levels: [
      { level: 1, label: "Guessing", answers: 18, accuracy: 0.39 },
      { level: 2, label: "Fairly sure", answers: 64, accuracy: 0.78 },
      { level: 3, label: "Certain", answers: 41, accuracy: 0.71 },
    ],
    note: `When you feel certain you're right 71% of the time. Slow down on "easy" questions: overconfidence is how marks (and patients) are lost.`,
  },
  activity: activityGrid(activityDays, "2026-11-25", 12),
};

export const progressEmpty: ProgressData = {
  ...progress,
  dueChecks: [],
  exams: [],
  stats: { totalXp: 0, level: levelFor(0), streak: 0, freezes: 0, todayDone: false, dueCount: 0 },
  memory: { cards: 0, strength: null, slipping: 0 },
  topics: [],
  clinical: { cases: 0, domains: [], recent: [] },
  osce: { attempts: 0, average: null, sequence: null, stations: [] },
  calibration: null,
  activity: activityGrid([], "2026-11-25", 12),
};
