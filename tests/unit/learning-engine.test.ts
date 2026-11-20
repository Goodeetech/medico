import { describe, expect, it } from "vitest";
import { TOPIC_RELATIONS, CURRICULUM } from "@/server/curriculum/seed-data";
import { cardColumns, newCard, retrievability, reviewCard, reviveCard } from "@/server/learning/fsrs";
import {
  blockingPrerequisites,
  checkpointPassed,
  findCycle,
  sectionAfterCheckpoint,
  sectionStatuses,
  topicExitStatus,
  topologicalOrder,
  type TopicStatus,
} from "@/server/learning/gates";
import { MaxHeap, fillBudget } from "@/server/learning/heap";
import { computeMastery, dimensionScore, type ItemEvidence } from "@/server/learning/mastery";
import { addDays, computeStreak, levelFor, nextCombo, xpFor } from "@/server/learning/motivation";
import { gradeForAnswer } from "@/server/learning/rating";

const T0 = new Date("2026-11-20T08:00:00Z");
const minutes = (a: Date, b: Date) => (b.getTime() - a.getTime()) / 60_000;

// Deterministic pseudo-random generator for property tests.
function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

describe("FSRS scheduling", () => {
  it("brings a new card back within the session, then graduates it to days", async () => {
    const c0 = await newCard(T0);
    const r1 = await reviewCard(c0, 3, T0);
    const due1 = cardColumns(r1.card).due;
    expect(minutes(T0, due1)).toBeLessThanOrEqual(10);
    const r2 = await reviewCard(r1.card, 3, due1);
    expect(minutes(due1, cardColumns(r2.card).due)).toBeGreaterThanOrEqual(24 * 60);
  });

  it("sends a forgotten review card back to a short relearning step and counts the lapse", async () => {
    let card = (await reviewCard(await newCard(T0), 3, T0)).card;
    let at = cardColumns(card).due;
    card = (await reviewCard(card, 3, at)).card;
    at = cardColumns(card).due;
    const lapsed = await reviewCard(card, 1, at);
    expect(minutes(at, cardColumns(lapsed.card).due)).toBeLessThanOrEqual(10);
    expect(cardColumns(lapsed.card).lapses).toBe(1);
  });

  it("survives a JSON (jsonb) round trip", async () => {
    const card = (await reviewCard(await newCard(T0), 3, T0)).card;
    const back = reviveCard(JSON.parse(JSON.stringify(card)));
    const at = cardColumns(back).due;
    await expect(reviewCard(back, 3, at)).resolves.toBeTruthy();
  });

  it("predicts lower recall the longer since review, and 0 for unseen cards", async () => {
    const card = (await reviewCard(await newCard(T0), 3, T0)).card;
    const soon = await retrievability(card, new Date(T0.getTime() + 3_600_000));
    const later = await retrievability(card, new Date(T0.getTime() + 30 * 86_400_000));
    expect(soon).toBeGreaterThan(later);
    expect(await retrievability(await newCard(T0), T0)).toBe(0);
  });
});

describe("answer → grade", () => {
  it("maps outcomes per §3.3", () => {
    expect(gradeForAnswer({ correct: false, confidence: 3 })).toBe(1);
    expect(gradeForAnswer({ correct: false, partial: true })).toBe(2);
    expect(gradeForAnswer({ correct: true, confidence: 1 })).toBe(2);
    expect(gradeForAnswer({ correct: true, confidence: 2, responseMs: 30_000, medianMs: 10_000 })).toBe(2);
    expect(gradeForAnswer({ correct: true, confidence: 2 })).toBe(3);
    expect(gradeForAnswer({ correct: true, confidence: 3, responseMs: 4_000, medianMs: 10_000, recentLapses: 0 })).toBe(4);
    expect(gradeForAnswer({ correct: true, confidence: 3, responseMs: 4_000, medianMs: 10_000, recentLapses: 1 })).toBe(3);
  });
});

describe("mastery (§3.5)", () => {
  const item = (tier: 1 | 2 | 3, p: number, difficulty = 3): ItemEvidence => ({ tier, p, difficulty });

  it("starts at the prior with no evidence and labels the topic not started", () => {
    const m = computeMastery({ items: [], knowledgePoints: 10, knowledgePointsTested: 0, hasLongIntervalSuccess: false });
    expect(m.recall).toBeCloseTo(0.3);
    expect(m.label).toBe("not_started");
  });

  it("property: adding a perfectly recalled item never lowers a dimension score", () => {
    const r = rng(42);
    for (let run = 0; run < 200; run++) {
      const items = Array.from({ length: Math.floor(r() * 12) }, () => item(1, r(), 1 + Math.floor(r() * 5)));
      expect(dimensionScore([...items, item(1, 1)])).toBeGreaterThanOrEqual(dimensionScore(items) - 1e-12);
    }
  });

  it("property: lowering any item's recall never raises the score", () => {
    const r = rng(7);
    for (let run = 0; run < 200; run++) {
      const items = Array.from({ length: 1 + Math.floor(r() * 12) }, () => item(1, r()));
      const i = Math.floor(r() * items.length);
      const worse = items.map((x, j) => (j === i ? { ...x, p: x.p * r() } : x));
      expect(dimensionScore(worse)).toBeLessThanOrEqual(dimensionScore(items) + 1e-12);
    }
  });

  it("thin evidence can't produce a high score", () => {
    expect(dimensionScore([item(1, 1), item(1, 1)])).toBeLessThan(0.75);
  });

  it("recall without application is never proficient or mastered", () => {
    const recallOnly = Array.from({ length: 30 }, () => item(1, 0.98));
    const m = computeMastery({ items: recallOnly, knowledgePoints: 10, knowledgePointsTested: 10, hasLongIntervalSuccess: true });
    expect(["proficient", "mastered"]).not.toContain(m.label);
  });

  it("mastered requires long-interval proof, not just high scores", () => {
    const strong = [1, 2, 3].flatMap((t) => Array.from({ length: 20 }, () => item(t as 1 | 2 | 3, 0.97)));
    const base = { items: strong, knowledgePoints: 10, knowledgePointsTested: 10 };
    expect(computeMastery({ ...base, hasLongIntervalSuccess: false }).label).toBe("proficient");
    expect(computeMastery({ ...base, hasLongIntervalSuccess: true }).label).toBe("mastered");
  });
});

describe("mastery gates (§3.9)", () => {
  it("checkpoint needs every answer right and at least one why-question", () => {
    expect(checkpointPassed([{ correct: true, tier: 1 }, { correct: true, tier: 2 }])).toBe(true);
    expect(checkpointPassed([{ correct: true, tier: 1 }, { correct: true, tier: 1 }])).toBe(false);
    expect(checkpointPassed([{ correct: false, tier: 2 }, { correct: true, tier: 1 }])).toBe(false);
    expect(checkpointPassed([])).toBe(false);
  });

  it("a section becomes stuck after 3 failed cycles", () => {
    let s = sectionAfterCheckpoint(0, false);
    s = sectionAfterCheckpoint(s.attempts, false);
    expect(s.status).toBe("open");
    expect(sectionAfterCheckpoint(s.attempts, false).status).toBe("stuck");
    expect(sectionAfterCheckpoint(5, true).status).toBe("passed");
  });

  it("sections open strictly in order", () => {
    expect(sectionStatuses([true, false, false])).toEqual(["passed", "open", "locked"]);
    expect(sectionStatuses([true, true, true])).toEqual(["passed", "passed", "passed"]);
  });

  it("topic exit: learned_pending until the delayed check passes", () => {
    const e = { allSectionsPassed: true, teachBackScore: 0.8, hasCriticalMisconception: false, vignettePassed: true, delayedCheckPassed: false };
    expect(topicExitStatus(e)).toBe("learned_pending");
    expect(topicExitStatus({ ...e, delayedCheckPassed: true })).toBe("learned");
    expect(topicExitStatus({ ...e, teachBackScore: 0.6 })).toBe("in_progress");
    expect(topicExitStatus({ ...e, hasCriticalMisconception: true })).toBe("in_progress");
  });

  it("prerequisites lock only when they have playable content and aren't learned_pending yet", () => {
    const prereqs = new Map([["aki", ["renal-physiology"]]]);
    const status = new Map<string, TopicStatus>([["renal-physiology", "in_progress"]]);
    const all = () => true;
    expect(blockingPrerequisites("aki", prereqs, (t) => status.get(t), all)).toEqual(["renal-physiology"]);
    expect(blockingPrerequisites("aki", prereqs, (t) => status.get(t), () => false)).toEqual([]);
    status.set("renal-physiology", "learned_pending");
    expect(blockingPrerequisites("aki", prereqs, (t) => status.get(t), all)).toEqual([]);
    status.set("renal-physiology", "in_progress");
    expect(blockingPrerequisites("aki", prereqs, (t) => status.get(t), all, new Set(["aki"]))).toEqual([]);
  });
});

describe("prerequisite graph", () => {
  const prereqEdges = TOPIC_RELATIONS.filter(([, , k]) => k === "prerequisite").map(([a, b]) => [a, b] as const);
  const allTopics = CURRICULUM.flatMap((s) => s.specialties.flatMap((sp) => sp.topics.map((t) => t.slug)));

  it("finds cycles and accepts DAGs", () => {
    expect(findCycle([["a", "b"], ["b", "c"], ["c", "a"]])).toEqual(["a", "b", "c", "a"]);
    expect(findCycle([["a", "b"], ["a", "c"], ["b", "c"]])).toBeNull();
    expect(findCycle(prereqEdges)).toBeNull();
  });

  it("topological order puts every prerequisite before what builds on it (whole curriculum)", () => {
    const order = topologicalOrder(allTopics, prereqEdges);
    const pos = new Map(order.map((t, i) => [t, i]));
    expect(order).toHaveLength(allTopics.length);
    for (const [a, b] of prereqEdges) expect(pos.get(a)!).toBeLessThan(pos.get(b)!);
  });

  it("topological order is stable and throws on cycles", () => {
    expect(topologicalOrder(["x", "y", "z"], [])).toEqual(["x", "y", "z"]);
    expect(() => topologicalOrder(["a", "b"], [["a", "b"], ["b", "a"]])).toThrow(/cycle/);
  });
});

describe("heap & budget filler", () => {
  it("pops in descending priority", () => {
    const r = rng(3);
    const values = Array.from({ length: 500 }, () => Math.floor(r() * 1000));
    const heap = new MaxHeap(values, (v) => v);
    const out: number[] = [];
    while (heap.size) out.push(heap.pop()!);
    expect(out).toEqual([...values].sort((a, b) => b - a));
  });

  it("fills a time budget by value per minute without exceeding it", () => {
    const items = [
      { id: "a", v: 10, m: 10 },
      { id: "b", v: 9, m: 3 },
      { id: "c", v: 5, m: 2 },
      { id: "d", v: 1, m: 1 },
    ];
    const chosen = fillBudget(items, 6, (x) => x.v, (x) => x.m);
    expect(chosen.map((x) => x.id)).toEqual(["b", "c", "d"]);
    expect(chosen.reduce((n, x) => n + x.m, 0)).toBeLessThanOrEqual(6);
  });
});

describe("motivation (§3.12)", () => {
  it("never charges XP for a miss and rewards spaced recall more", () => {
    expect(xpFor({ kind: "answer", correct: false, tier: 3, intervalDays: 30, combo: 5 })).toBe(0);
    const fresh = xpFor({ kind: "answer", correct: true, tier: 1, intervalDays: 0, combo: 0 });
    const spaced = xpFor({ kind: "answer", correct: true, tier: 1, intervalDays: 30, combo: 0 });
    expect(spaced).toBeGreaterThan(fresh);
    expect(nextCombo(4, false)).toBe(0);
    expect(nextCombo(4, true)).toBe(5);
  });

  it("levels are motivational bands", () => {
    expect(levelFor(0).name).toBe("Medical Student");
    expect(levelFor(1_000).name).toBe("Junior Clinician");
    expect(levelFor(999).xpToNext).toBe(1);
  });

  it("streak: today pending doesn't break it; a missed day breaks it without a freeze", () => {
    const today = "2026-11-20";
    const days = [3, 2, 1].map((n) => ({ day: addDays(today, -n), qualified: true }));
    expect(computeStreak(days, today).streak).toBe(3);
    expect(computeStreak([...days, { day: today, qualified: true }], today).streak).toBe(4);
    const gap = [{ day: addDays(today, -3), qualified: true }, { day: addDays(today, -1), qualified: true }];
    expect(computeStreak(gap, today).streak).toBe(1);
  });

  it("streak: a freeze earned by 7 days covers one missed day", () => {
    const today = "2026-11-20";
    const days = Array.from({ length: 7 }, (_, i) => ({ day: addDays(today, -10 + i), qualified: true }));
    // Days -10..-4 qualified (earns a freeze), -3 missed, -2 and -1 qualified.
    days.push({ day: addDays(today, -2), qualified: true }, { day: addDays(today, -1), qualified: true });
    const s = computeStreak(days, today);
    expect(s.streak).toBe(9);
    expect(s.frozenDays).toEqual([addDays(today, -3)]);
  });
});
