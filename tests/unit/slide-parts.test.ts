import { describe, expect, it } from "vitest";
import { cleanSlideText, fitRanges, splitIntoParts } from "@/server/slides/parts";

const L = { maxSlides: 20, maxChars: 9000, minTail: 5 };

describe("splitIntoParts", () => {
  it("keeps a short deck in one part", () => {
    expect(splitIntoParts(Array(12).fill(200), L)).toEqual([{ partNo: 1, slideFrom: 1, slideTo: 12 }]);
  });

  it("splits by slide count and covers every slide exactly once, in order", () => {
    const parts = splitIntoParts(Array(45).fill(100), L);
    expect(parts.map((p) => [p.slideFrom, p.slideTo])).toEqual([
      [1, 20],
      [21, 40],
      [41, 45],
    ]);
  });

  it("merges a tiny tail into the previous part", () => {
    const parts = splitIntoParts(Array(43).fill(100), L);
    expect(parts.map((p) => [p.slideFrom, p.slideTo])).toEqual([
      [1, 20],
      [21, 43],
    ]);
  });

  it("splits text-heavy slides by characters", () => {
    const parts = splitIntoParts(Array(12).fill(2000), L);
    expect(parts.every((p) => p.slideTo - p.slideFrom + 1 <= 4)).toBe(true);
    expect(parts[0].slideFrom).toBe(1);
    expect(parts.at(-1)!.slideTo).toBe(12);
    for (let i = 1; i < parts.length; i++) expect(parts[i].slideFrom).toBe(parts[i - 1].slideTo + 1);
  });

  it("never makes an empty part, even for one huge slide", () => {
    expect(splitIntoParts([20000, 50], L)).toEqual([{ partNo: 1, slideFrom: 1, slideTo: 2 }]);
  });

  it("handles an empty deck", () => {
    expect(splitIntoParts([], L)).toEqual([]);
  });
});

describe("cleanSlideText", () => {
  it("collapses whitespace and drops blank lines", () => {
    expect(cleanSlideText("  Herd   immunity \n\n\t threshold  = 1 - 1/R0  \n")).toBe("Herd immunity\nthreshold = 1 - 1/R0");
  });
});

describe("fitRanges", () => {
  const r = (a: [number, number][]) => a.map(([slide_from, slide_to]) => ({ slide_from, slide_to }));
  it("keeps valid ranges", () => {
    expect(fitRanges(r([[21, 25], [26, 33], [34, 40]]), 21, 40)).toEqual(r([[21, 25], [26, 33], [34, 40]]));
  });
  it("closes gaps and overlaps and covers the whole part", () => {
    expect(fitRanges(r([[22, 24], [24, 30], [35, 38]]), 21, 40)).toEqual(r([[21, 24], [25, 30], [31, 40]]));
  });
  it("never goes outside the part", () => {
    for (const s of fitRanges(r([[1, 1], [1, 1], [1, 1]]), 5, 6)) {
      expect(s.slide_from).toBeGreaterThanOrEqual(5);
      expect(s.slide_to).toBeLessThanOrEqual(6);
      expect(s.slide_from).toBeLessThanOrEqual(s.slide_to);
    }
  });
});
