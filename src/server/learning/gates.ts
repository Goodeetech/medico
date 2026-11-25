/**
 * Mastery gates (docs/ARCHITECTURE.md §3.9) and the prerequisite graph (§3.11). Pure.
 * Gates are hard by default (decision D13); overrides are deliberate and recorded elsewhere.
 */

// ───────────── Gate 1: section checkpoint ─────────────

export type CheckpointAnswer = { correct: boolean; tier: 1 | 2 | 3 };

/** After this many failed cycles a section is "stuck" and the tutor takes over. */
export const MAX_SECTION_CYCLES = 3;

/** Pass = every answer correct AND at least one why/mechanism (tier ≥ 2) question, so recognition alone never passes. */
export function checkpointPassed(answers: CheckpointAnswer[]): boolean {
  return answers.length > 0 && answers.every((a) => a.correct) && answers.some((a) => a.tier >= 2);
}

export type SectionStatus = "locked" | "open" | "passed" | "stuck";

export function sectionAfterCheckpoint(prevAttempts: number, passed: boolean): { status: SectionStatus; attempts: number } {
  const attempts = prevAttempts + 1;
  if (passed) return { status: "passed", attempts };
  return { status: attempts >= MAX_SECTION_CYCLES ? "stuck" : "open", attempts };
}

/** Sections open strictly in order: a section is playable only when every earlier one is passed. */
export function sectionStatuses(passedFlags: boolean[], stuckFlags: boolean[] = []): SectionStatus[] {
  let blocked = false;
  return passedFlags.map((passed, i) => {
    if (passed) return "passed";
    if (blocked) return "locked";
    blocked = true;
    return stuckFlags[i] ? "stuck" : "open";
  });
}

// ───────────── Gate 2: topic exit ─────────────

export type TopicStatus = "locked" | "available" | "in_progress" | "learned_pending" | "learned";

export const TEACH_BACK_PASS = 0.7;
export const DELAYED_CHECK_HOURS = 24;

export type TopicEvidence = {
  allSectionsPassed: boolean;
  teachBackScore: number | null;
  hasCriticalMisconception: boolean;
  vignettePassed: boolean;
  delayedCheckPassed: boolean;
};

export function topicExitStatus(e: TopicEvidence): TopicStatus {
  const exitReady =
    e.allSectionsPassed &&
    e.teachBackScore !== null &&
    e.teachBackScore >= TEACH_BACK_PASS &&
    !e.hasCriticalMisconception &&
    e.vignettePassed;
  if (!exitReady) return "in_progress";
  return e.delayedCheckPassed ? "learned" : "learned_pending";
}

export function delayedCheckDueAt(learnedPendingAt: Date): Date {
  return new Date(learnedPendingAt.getTime() + DELAYED_CHECK_HOURS * 3_600_000);
}

// ───────────── Gate 3: prerequisite lock ─────────────

const RANK: Record<TopicStatus, number> = { locked: 0, available: 1, in_progress: 2, learned_pending: 3, learned: 4 };

/** Unmet prerequisites that actually lock `topic`. Prerequisites with no playable content never lock (they're only recommended). */
export function blockingPrerequisites(
  topic: string,
  prerequisitesOf: ReadonlyMap<string, readonly string[]>,
  statusOf: (topic: string) => TopicStatus | undefined,
  isPlayable: (topic: string) => boolean,
  overridden: ReadonlySet<string> = new Set(),
): string[] {
  if (overridden.has(topic)) return [];
  return (prerequisitesOf.get(topic) ?? []).filter(
    (p) => isPlayable(p) && RANK[statusOf(p) ?? "available"] < RANK.learned_pending,
  );
}

// ───────────── Graph algorithms ─────────────

export type Edge = readonly [from: string, to: string];

/** Returns a cycle (as a node path) if the directed graph has one, else null. DFS with three colours, O(V+E). */
export function findCycle(edges: readonly Edge[]): string[] | null {
  const adj = new Map<string, string[]>();
  for (const [a, b] of edges) adj.set(a, [...(adj.get(a) ?? []), b]);
  const colour = new Map<string, 0 | 1 | 2>(); // 0 unvisited · 1 on stack · 2 done
  const stack: string[] = [];
  let found: string[] | null = null;

  const visit = (n: string): boolean => {
    colour.set(n, 1);
    stack.push(n);
    for (const m of adj.get(n) ?? []) {
      const c = colour.get(m) ?? 0;
      if (c === 1) {
        found = [...stack.slice(stack.indexOf(m)), m];
        return true;
      }
      if (c === 0 && visit(m)) return true;
    }
    stack.pop();
    colour.set(n, 2);
    return false;
  };
  for (const n of adj.keys()) if ((colour.get(n) ?? 0) === 0 && visit(n)) break;
  return found;
}

/**
 * Kahn's topological sort: a study order where every prerequisite comes before the topics built on it.
 * Ties keep the input order of `nodes` (stable), so curriculum order is respected. Throws on a cycle.
 */
export function topologicalOrder(nodes: readonly string[], edges: readonly Edge[]): string[] {
  const indeg = new Map(nodes.map((n) => [n, 0]));
  const adj = new Map<string, string[]>();
  for (const [a, b] of edges) {
    if (!indeg.has(a) || !indeg.has(b)) continue;
    adj.set(a, [...(adj.get(a) ?? []), b]);
    indeg.set(b, (indeg.get(b) ?? 0) + 1);
  }
  const position = new Map(nodes.map((n, i) => [n, i]));
  // Ready set kept sorted by original position (small graphs; a heap would be overkill here).
  const ready = nodes.filter((n) => indeg.get(n) === 0);
  const order: string[] = [];
  while (ready.length > 0) {
    const n = ready.shift()!;
    order.push(n);
    for (const m of adj.get(n) ?? []) {
      indeg.set(m, indeg.get(m)! - 1);
      if (indeg.get(m) === 0) {
        const at = ready.findIndex((r) => position.get(r)! > position.get(m)!);
        ready.splice(at === -1 ? ready.length : at, 0, m);
      }
    }
  }
  if (order.length !== nodes.length) throw new Error("Prerequisite graph has a cycle");
  return order;
}

// ───────────── Gate 2b: the delayed check (24 h after the explain-back) ─────────────

export const DELAYED_CHECK_SIZE = 5;
/** Pass = at least this share correct, including at least one why/application question. */
export const DELAYED_CHECK_PASS = 0.8;

export type CheckCandidate = { id: string; tier: 1 | 2 | 3; missedBefore: boolean };

/** Small deterministic PRNG so a draw is stable for a given attempt (refresh shows the same questions). */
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

/**
 * Draw the delayed check: one application (tier 3) question when available, one why (tier 2),
 * then questions the student got wrong before, then the rest at random. Pure and seeded.
 */
export function drawDelayedCheck(pool: CheckCandidate[], seed: number, size = DELAYED_CHECK_SIZE): string[] {
  const rand = mulberry32(seed);
  const shuffled = pool
    .map((c) => ({ c, k: rand() }))
    .sort((a, b) => a.k - b.k)
    .map((x) => x.c);
  const picked: CheckCandidate[] = [];
  const take = (pred: (c: CheckCandidate) => boolean, n = 1) => {
    for (const c of shuffled) {
      if (picked.length >= size || n <= 0) break;
      if (!picked.includes(c) && pred(c)) {
        picked.push(c);
        n--;
      }
    }
  };
  take((c) => c.tier === 3);
  take((c) => c.tier === 2);
  take((c) => c.missedBefore, size);
  take(() => true, size);
  return picked.map((c) => c.id);
}

export function delayedCheckPassed(answers: CheckpointAnswer[]): boolean {
  if (answers.length === 0) return false;
  const correct = answers.filter((a) => a.correct).length;
  return correct / answers.length >= DELAYED_CHECK_PASS && answers.some((a) => a.correct && a.tier >= 2);
}
