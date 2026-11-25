import { describe, expect, it } from "vitest";
import { activityGrid, calibration, calibrationNote, domainSkills, MIN_CALIBRATION } from "@/server/learning/progress";

describe("domainSkills", () => {
  it("weights items, ranks weakest first and puts thin evidence last", () => {
    const rows = [
      { domain: "history", awarded: true, weight: 2 },
      { domain: "history", awarded: false, weight: 2 },
      { domain: "safety", awarded: false, weight: 3 },
      { domain: "safety", awarded: true, weight: 1 },
      { domain: "examination", awarded: true, weight: 4 },
      { domain: "professionalism", awarded: false, weight: 1 },
    ];
    const out = domainSkills(rows);
    expect(out.map((d) => d.domain)).toEqual(["safety", "history", "examination", "professionalism"]);
    expect(out[0]).toMatchObject({ awarded: 1, total: 4, rate: 0.25, label: "Safety" });
  });

  it("is empty without evidence", () => {
    expect(domainSkills([])).toEqual([]);
  });
});

describe("calibration", () => {
  const rows = (n: number, confidence: number, correct: number) => Array.from({ length: n }, (_, i) => ({ confidence, correct: i < correct }));

  it("needs enough rated answers", () => {
    expect(calibration(rows(MIN_CALIBRATION - 1, 3, 5))).toBeNull();
  });

  it("computes accuracy per level and flags overconfidence", () => {
    const c = calibration([...rows(10, 3, 6), ...rows(10, 2, 8), ...rows(5, 1, 2)])!;
    expect(c.map((x) => [x.level, x.answers, x.accuracy])).toEqual([
      [1, 5, 0.4],
      [2, 10, 0.8],
      [3, 10, 0.6],
    ]);
    expect(calibrationNote(c)).toMatch(/certain you're right 60%/);
  });

  it("says nothing when well calibrated", () => {
    expect(calibrationNote(calibration([...rows(12, 3, 11), ...rows(10, 1, 4)])!)).toBeNull();
  });
});

describe("activityGrid", () => {
  it("builds Monday-first weeks ending this week, with fixed levels", () => {
    // 2026-11-25 is a Wednesday.
    const g = activityGrid(
      [
        { day: "2026-11-23", items: 5 },
        { day: "2026-11-24", items: 30 },
        { day: "2026-11-25", items: 60 },
      ],
      "2026-11-25",
      2,
    );
    expect(g).toHaveLength(2);
    expect(g[1][0]).toMatchObject({ day: "2026-11-23", items: 5, level: 1 });
    expect(g[1][1].level).toBe(3);
    expect(g[1][2]).toMatchObject({ day: "2026-11-25", level: 4, future: false });
    expect(g[1][3].future).toBe(true);
    expect(g[0][0].day).toBe("2026-11-16");
  });
});
