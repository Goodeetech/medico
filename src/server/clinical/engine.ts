/**
 * Deterministic core of the clerking simulator (docs/ARCHITECTURE.md §5.2–5.3). Pure: no I/O.
 * - Disclosure: which facts the patient may say this turn.
 * - Examination / investigations: straight from the case script (identical on every replay).
 * - Scoring: rubric arithmetic, critical-item cap.
 */
import { INVESTIGATION_CATALOGUE } from "./catalogue";
import { EXAM_SYSTEMS, type CaseFact, type ClinicalCase, type ExamSystem, type RubricItem } from "./types";

export type TurnKind = "introduction" | "consent" | "open_question" | "specific_question" | "empathy" | "closing" | "off_topic";

/**
 * Facts the patient may reveal this turn.
 * - specific facts: only if the mapper says the question asks about them;
 * - open facts: also when an open question touches their area (same category as an asked key, or a general open question about the complaint);
 * - volunteered facts: on any open question;
 * Already-revealed facts may be repeated (consistency), but never facts that weren't asked for.
 */
export function allowedFacts(c: ClinicalCase, turn: TurnKind, askedKeys: string[], alreadyRevealed: ReadonlySet<string>): CaseFact[] {
  const asked = new Set(askedKeys.filter((k) => c.facts.some((f) => f.key === k)));
  if (turn === "introduction" || turn === "consent" || turn === "empathy" || turn === "closing" || turn === "off_topic") {
    return c.facts.filter((f) => asked.has(f.key) && alreadyRevealed.has(f.key));
  }
  const askedCategories = new Set(c.facts.filter((f) => asked.has(f.key)).map((f) => f.category));
  return c.facts.filter((f) => {
    if (asked.has(f.key)) return true;
    if (turn !== "open_question") return false;
    if (f.disclosure === "volunteered") return true;
    return f.disclosure === "open" && (askedCategories.has(f.category) || (askedCategories.size === 0 && f.category === "hpc"));
  });
}

export function examine(c: ClinicalCase, system: ExamSystem): { finding: string; abnormal: boolean }[] {
  const scripted = c.exam.filter((e) => e.system === system);
  if (scripted.length) return scripted.map(({ finding, abnormal }) => ({ finding, abnormal }));
  return [{ finding: c.examDefaults?.[system] ?? "No abnormality detected.", abnormal: false }];
}

export function investigate(c: ClinicalCase, code: string): { name: string; result: string; abnormal: boolean } | null {
  const item = INVESTIGATION_CATALOGUE.find((i) => i.code === code);
  if (!item) return null;
  const scripted = c.investigations.find((i) => i.code === code);
  return scripted ? { name: item.name, result: scripted.result, abnormal: scripted.abnormal } : { name: item.name, result: item.normal, abnormal: false };
}

/** The turn that governs disclosure when a message is several things at once (e.g. "hello… tell me more"). */
export function primaryTurn(turns: TurnKind[]): TurnKind {
  const order: TurnKind[] = ["specific_question", "open_question", "closing", "consent", "introduction", "empathy", "off_topic"];
  return order.find((t) => turns.includes(t)) ?? "off_topic";
}

/* ───────────────────────────── Scoring ───────────────────────────── */

export type EncounterLog = {
  revealedFacts: ReadonlySet<string>;
  examined: ReadonlySet<ExamSystem>;
  investigations: ReadonlySet<string>;
  turns: ReadonlySet<TurnKind>;
};

/** Deterministic rubric items; judged items come from the model and are passed in. */
export function awardDeterministic(item: RubricItem, log: EncounterLog): boolean | null {
  switch (item.match.type) {
    case "fact":
      return log.revealedFacts.has(item.match.key);
    case "exam":
      return log.examined.has(item.match.system);
    case "investigation":
      return log.investigations.has(item.match.code);
    case "turn":
      return log.turns.has(item.match.turn);
    case "judged":
      return null;
  }
}

/** A missed critical item caps the total, so a dangerous omission can never score well. */
export const CRITICAL_CAP = 0.5;

export function scoreEncounter(rubric: RubricItem[], awarded: ReadonlyMap<string, boolean>) {
  const total = rubric.reduce((s, i) => s + i.weight, 0);
  const got = rubric.reduce((s, i) => s + (awarded.get(i.id) ? i.weight : 0), 0);
  const raw = total ? got / total : 0;
  const missedCritical = rubric.filter((i) => i.critical && !awarded.get(i.id));
  const score = missedCritical.length ? Math.min(raw, CRITICAL_CAP) : raw;
  const domains = new Map<string, { got: number; total: number }>();
  for (const i of rubric) {
    const d = domains.get(i.domain) ?? { got: 0, total: 0 };
    d.total += i.weight;
    if (awarded.get(i.id)) d.got += i.weight;
    domains.set(i.domain, d);
  }
  return { score, raw, missedCritical, domains };
}

/* ───────────────────────────── Validation ───────────────────────────── */

/** Structural checks every case must pass (run in tests). Returns a list of problems (empty = valid). */
export function validateCase(c: ClinicalCase): string[] {
  const problems: string[] = [];
  const factKeys = new Set<string>();
  for (const f of c.facts) {
    if (factKeys.has(f.key)) problems.push(`duplicate fact key ${f.key}`);
    factKeys.add(f.key);
    if (!/^[a-z0-9_]+$/.test(f.key)) problems.push(`bad fact key ${f.key}`);
  }
  const ids = new Set<string>();
  for (const r of c.rubric) {
    if (ids.has(r.id)) problems.push(`duplicate rubric id ${r.id}`);
    ids.add(r.id);
    if (r.weight <= 0) problems.push(`non-positive weight ${r.id}`);
    if (r.match.type === "fact" && !factKeys.has(r.match.key)) problems.push(`rubric ${r.id} → unknown fact ${r.match.key}`);
    if (r.match.type === "exam" && !EXAM_SYSTEMS.includes(r.match.system)) problems.push(`rubric ${r.id} → unknown system`);
    if (r.match.type === "investigation" && !INVESTIGATION_CATALOGUE.some((i) => i.code === (r.match as { code: string }).code)) problems.push(`rubric ${r.id} → unknown investigation`);
  }
  for (const i of c.investigations) if (!INVESTIGATION_CATALOGUE.some((x) => x.code === i.code)) problems.push(`unknown investigation ${i.code}`);
  if (!c.rubric.some((r) => r.critical)) problems.push("no critical rubric item");
  if (!c.facts.some((f) => f.disclosure === "volunteered")) problems.push("no volunteered fact (patient would say nothing)");
  for (const f of c.facts.filter((f) => f.redFlag)) if (!f.why) problems.push(`red flag ${f.key} needs a 'why'`);
  return problems;
}
