import { describe, expect, it } from "vitest";
import { delayedCheckPassed, drawDelayedCheck, type CheckCandidate } from "@/server/learning/gates";

const pool: CheckCandidate[] = [
  ...Array.from({ length: 6 }, (_, i) => ({ id: `r${i}`, tier: 1 as const, missedBefore: i === 4 })),
  ...Array.from({ length: 4 }, (_, i) => ({ id: `w${i}`, tier: 2 as const, missedBefore: i === 2 })),
  { id: "case", tier: 3 as const, missedBefore: false },
];

describe("drawDelayedCheck", () => {
  it("draws 5 distinct questions including the case, a why question and earlier misses", () => {
    const ids = drawDelayedCheck(pool, 7);
    expect(ids).toHaveLength(5);
    expect(new Set(ids).size).toBe(5);
    expect(ids).toContain("case");
    expect(ids.some((id) => id.startsWith("w"))).toBe(true);
    expect(ids).toContain("r4");
    expect(ids).toContain("w2");
  });

  it("is stable for a seed and varies across seeds", () => {
    expect(drawDelayedCheck(pool, 3)).toEqual(drawDelayedCheck(pool, 3));
    const draws = new Set([1, 2, 3, 4, 5, 6].map((s) => drawDelayedCheck(pool, s).sort().join()));
    expect(draws.size).toBeGreaterThan(1);
  });

  it("copes with a small pool", () => {
    expect(drawDelayedCheck(pool.slice(0, 3), 1)).toHaveLength(3);
    expect(drawDelayedCheck([], 1)).toEqual([]);
  });
});

describe("delayedCheckPassed", () => {
  const a = (correct: boolean, tier: 1 | 2 | 3 = 1) => ({ correct, tier });
  it("needs 80% and a correct why/application answer", () => {
    expect(delayedCheckPassed([a(true, 3), a(true), a(true), a(true), a(false)])).toBe(true);
    expect(delayedCheckPassed([a(true, 3), a(true), a(true), a(false), a(false)])).toBe(false);
    expect(delayedCheckPassed([a(false, 2), a(true), a(true), a(true), a(true)])).toBe(false);
    expect(delayedCheckPassed([])).toBe(false);
  });
});
