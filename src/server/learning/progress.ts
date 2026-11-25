/**
 * Progress aggregations (docs/ARCHITECTURE.md §3.5, §6). Pure: the repository feeds rows in.
 * Every number shown on the Progress tab comes from here, and only from recorded evidence.
 */
import { addDays } from "./motivation";

// ───────────── Clinical skill by rubric domain ─────────────

export const DOMAIN_LABEL: Record<string, string> = {
  history: "History taking",
  communication: "Communication",
  red_flags: "Red flags",
  examination: "Examination",
  investigations: "Investigations",
  interpretation: "Interpreting results",
  differential: "Diagnosis & differentials",
  management: "Management",
  safety: "Safety",
  professionalism: "Professionalism",
};

/** A domain needs this many checklist items of evidence before it is ranked. */
export const MIN_DOMAIN_ITEMS = 3;

export type DomainSkill = { domain: string; label: string; awarded: number; total: number; rate: number };

/** Share of checklist items achieved per domain, weakest first (domains with too little evidence last). */
export function domainSkills(rows: { domain: string; awarded: boolean; weight: number }[]): DomainSkill[] {
  const acc = new Map<string, { a: number; t: number }>();
  for (const r of rows) {
    const d = acc.get(r.domain) ?? { a: 0, t: 0 };
    d.t += r.weight;
    if (r.awarded) d.a += r.weight;
    acc.set(r.domain, d);
  }
  const out = [...acc.entries()].map(([domain, { a, t }]) => ({ domain, label: DOMAIN_LABEL[domain] ?? domain, awarded: a, total: t, rate: t > 0 ? a / t : 0 }));
  return out.sort((x, y) => {
    const ex = x.total >= MIN_DOMAIN_ITEMS ? 0 : 1;
    const ey = y.total >= MIN_DOMAIN_ITEMS ? 0 : 1;
    return ex - ey || x.rate - y.rate || x.label.localeCompare(y.label);
  });
}

// ───────────── Confidence calibration ─────────────

/** Below this many rated answers calibration isn't shown (too noisy to mean anything). */
export const MIN_CALIBRATION = 20;

export type Calibration = { level: 1 | 2 | 3; label: string; answers: number; accuracy: number }[];

const CONFIDENCE_LABEL = { 1: "Guessing", 2: "Fairly sure", 3: "Certain" } as const;

/** Accuracy at each confidence level the student chose. Null when there is too little evidence. */
export function calibration(rows: { confidence: number; correct: boolean }[]): Calibration | null {
  if (rows.length < MIN_CALIBRATION) return null;
  return ([1, 2, 3] as const).map((level) => {
    const r = rows.filter((x) => x.confidence === level);
    return { level, label: CONFIDENCE_LABEL[level], answers: r.length, accuracy: r.length ? r.filter((x) => x.correct).length / r.length : 0 };
  });
}

/** One line of advice from the calibration, or null. Overconfidence is the dangerous direction. */
export function calibrationNote(c: Calibration): string | null {
  const certain = c[2];
  const guessing = c[0];
  if (certain.answers >= 8 && certain.accuracy < 0.8) return `When you feel certain you're right ${Math.round(certain.accuracy * 100)}% of the time. Slow down on "easy" questions: overconfidence is how marks (and patients) are lost.`;
  if (guessing.answers >= 8 && guessing.accuracy > 0.7) return `Even when guessing you're right ${Math.round(guessing.accuracy * 100)}% of the time. You know more than you think; trust your reasoning.`;
  return null;
}

// ───────────── Activity grid ─────────────

export type ActivityCell = { day: string; items: number; level: 0 | 1 | 2 | 3 | 4; future: boolean };

/**
 * `weeks` columns × 7 rows (Mon–Sun) ending with the week containing `today` (ISO yyyy-mm-dd).
 * Levels: 0 none, then 1–4 by items answered (1–9, 10–24, 25–49, 50+), fixed so colours mean the same thing every week.
 */
export function activityGrid(days: { day: string; items: number }[], today: string, weeks = 12): ActivityCell[][] {
  const by = new Map(days.map((d) => [d.day, d.items]));
  const dow = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
  const start = addDays(today, -dow - 7 * (weeks - 1));
  const level = (n: number): ActivityCell["level"] => (n <= 0 ? 0 : n < 10 ? 1 : n < 25 ? 2 : n < 50 ? 3 : 4);
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const day = addDays(start, w * 7 + d);
      const items = by.get(day) ?? 0;
      return { day, items, level: level(items), future: day > today };
    }),
  );
}
