/**
 * Fun-first habit loop (docs/ARCHITECTURE.md §3.12). Pure.
 * XP rewards evidence of learning (not app opens); misses never cost anything.
 */

export type XpEvent =
  | { kind: "answer"; correct: boolean; tier: 1 | 2 | 3; intervalDays: number; combo: number }
  | { kind: "section_passed" }
  | { kind: "boss_passed" }
  | { kind: "rapid_round_done"; correct: number; total: number };

/** Longer gaps before a correct recall prove more durable memory, so they earn more (capped). */
export function xpFor(e: XpEvent): number {
  switch (e.kind) {
    case "answer": {
      if (!e.correct) return 0;
      const base = [0, 5, 8, 12][e.tier];
      const spacing = 1 + Math.min(1, Math.log10(1 + Math.max(0, e.intervalDays)) / 1.5);
      const comboBonus = Math.min(e.combo, 10);
      return Math.round(base * spacing) + comboBonus;
    }
    case "section_passed":
      return 25;
    case "boss_passed":
      return 150;
    case "rapid_round_done":
      return e.total > 0 ? 10 + Math.round((20 * e.correct) / e.total) : 0;
  }
}

/** Consecutive-correct counter; a miss resets it but takes nothing away. */
export function nextCombo(combo: number, correct: boolean): number {
  return correct ? combo + 1 : 0;
}

export const LEVELS = [
  { name: "Medical Student", xp: 0 },
  { name: "Junior Clinician", xp: 1_000 },
  { name: "Clinical Thinker", xp: 5_000 },
  { name: "Diagnostic Strategist", xp: 15_000 },
  { name: "Clinical Mastery", xp: 40_000 },
] as const;

export function levelFor(totalXp: number) {
  let i = 0;
  while (i + 1 < LEVELS.length && totalXp >= LEVELS[i + 1].xp) i++;
  const current = LEVELS[i];
  const next = LEVELS[i + 1] ?? null;
  const progress = next ? (totalXp - current.xp) / (next.xp - current.xp) : 1;
  return { index: i, name: current.name, next: next?.name ?? null, xpToNext: next ? next.xp - totalXp : 0, progress };
}

/** A day qualifies for the streak after one completed round (meaningful learning, not just opening the app). */
export const QUALIFYING_ROUNDS = 1;
/** One freeze is earned for every 7 qualified days; at most 2 can be banked. */
export const FREEZE_EVERY = 7;
export const MAX_FREEZES = 2;

export type Day = { day: string; qualified: boolean };

/**
 * Current streak, counting back from `today` (ISO yyyy-mm-dd) over `days` sorted ascending.
 * Today not yet qualified doesn't break the streak (the day isn't over). Missed days are
 * covered by banked freezes (earned every FREEZE_EVERY qualified days, capped), oldest first.
 */
export function computeStreak(days: Day[], today: string): { streak: number; freezesLeft: number; frozenDays: string[] } {
  const qualified = new Set(days.filter((d) => d.qualified).map((d) => d.day));
  if (qualified.size === 0) return { streak: 0, freezesLeft: 0, frozenDays: [] };

  // Walk forward from the first qualified day, banking freezes and spending them on gaps.
  const first = [...qualified].sort()[0];
  let streak = 0;
  let freezes = 0;
  let sinceFreeze = 0;
  const frozenDays: string[] = [];
  let frozenRun: string[] = [];
  for (let d = first; d <= today; d = addDays(d, 1)) {
    if (qualified.has(d)) {
      streak++;
      sinceFreeze++;
      frozenDays.push(...frozenRun);
      frozenRun = [];
      if (sinceFreeze >= FREEZE_EVERY) {
        freezes = Math.min(MAX_FREEZES, freezes + 1);
        sinceFreeze = 0;
      }
    } else if (d === today) {
      // Today is still open.
    } else if (freezes > 0) {
      freezes--;
      frozenRun.push(d);
    } else {
      streak = 0;
      sinceFreeze = 0;
      frozenRun = [];
    }
  }
  return { streak, freezesLeft: freezes, frozenDays };
}

export function addDays(isoDay: string, n: number): string {
  const d = new Date(`${isoDay}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
