import { describe, expect, it } from "vitest";
import { CRITICAL_CAP, longestIncreasingSubsequence, scoreAttempt, sequenceScore, validateStation } from "@/server/osce/engine";
import { getStation, STATIONS } from "@/server/osce/stations";

const cvs = getStation("cardiovascular-examination")!;
const all = cvs.steps.slice().sort((a, b) => a.order - b.order).map((s) => s.key);

describe("stations", () => {
  it.each(STATIONS.map((x) => [x.slug, x] as const))("%s is valid", (_s, st) => {
    expect(validateStation(st)).toEqual([]);
  });
});

describe("longest increasing subsequence", () => {
  it("matches known answers", () => {
    expect(longestIncreasingSubsequence([])).toBe(0);
    expect(longestIncreasingSubsequence([1, 2, 3])).toBe(3);
    expect(longestIncreasingSubsequence([3, 2, 1])).toBe(1);
    expect(longestIncreasingSubsequence([10, 9, 2, 5, 3, 7, 101, 18])).toBe(4);
  });
  it("property: agrees with an O(n²) reference on random inputs", () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) % 50);
    const ref = (xs: number[]) => {
      const d = xs.map(() => 1);
      for (let i = 0; i < xs.length; i++) for (let j = 0; j < i; j++) if (xs[j] < xs[i]) d[i] = Math.max(d[i], d[j] + 1);
      return xs.length ? Math.max(...d) : 0;
    };
    for (let r = 0; r < 300; r++) {
      const xs = Array.from({ length: rnd() % 20 }, rnd);
      expect(longestIncreasingSubsequence(xs)).toBe(ref(xs));
    }
  });
});

describe("OSCE scoring", () => {
  it("perfect order scores 1 for sequence; one step done early only costs that step", () => {
    expect(sequenceScore(cvs, all)).toBe(1);
    const early = ["auscultation", ...all.filter((k) => k !== "auscultation")];
    expect(sequenceScore(cvs, early)).toBeCloseTo((all.length - 1) / all.length);
  });

  it("missing a critical step caps the score", () => {
    const noAusc = all.filter((k) => k !== "auscultation");
    const q = new Map(cvs.examinerQuestions.map((x) => [x.id, true]));
    const s = scoreAttempt(cvs, noAusc, q, 5);
    expect(s.raw).toBeGreaterThan(0.8);
    expect(s.score).toBe(CRITICAL_CAP);
  });

  it("everything done well scores 100%", () => {
    const q = new Map(cvs.examinerQuestions.map((x) => [x.id, true]));
    expect(scoreAttempt(cvs, all, q, 5).score).toBeCloseTo(1);
  });
});
