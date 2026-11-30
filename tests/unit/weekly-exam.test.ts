import { describe, expect, it } from "vitest";
import { scoreExam, seedFrom, selectExamQuestions, weekStartFor, type ExamCandidate } from "@/server/learning/weekly-exam";

const make = (topicId: string, count: number, recall: number | null, tiers: (1 | 2 | 3)[] = [1, 2]): ExamCandidate[] =>
  Array.from({ length: count }, (_, i) => ({ id: `${topicId}-${i}`, topicId, tier: tiers[i % tiers.length], recall }));

describe("weekStartFor", () => {
  it("returns the Monday of the week", () => {
    expect(weekStartFor("2026-11-30")).toBe("2026-11-30"); // Monday
    expect(weekStartFor("2026-12-06")).toBe("2026-11-30"); // Sunday
    expect(weekStartFor("2026-12-02")).toBe("2026-11-30");
  });
});

describe("selectExamQuestions", () => {
  const pool = [...make("weak", 15, 0.4), ...make("mid", 15, 0.7), ...make("strong", 15, 0.95), ...make("cases", 4, 0.6, [3])];

  it("picks the requested number of distinct questions", () => {
    const ids = selectExamQuestions(pool, 1);
    expect(ids).toHaveLength(20);
    expect(new Set(ids).size).toBe(20);
  });

  it("gives weaker topics more questions but still includes strong ones", () => {
    const ids = selectExamQuestions(pool, 2);
    const count = (t: string) => ids.filter((id) => id.startsWith(`${t}-`)).length;
    expect(count("weak")).toBeGreaterThan(count("strong"));
    expect(count("strong")).toBeGreaterThan(0);
  });

  it("includes clinical cases when available", () => {
    const ids = selectExamQuestions(pool, 3);
    expect(ids.filter((id) => id.startsWith("cases-")).length).toBeGreaterThanOrEqual(2);
  });

  it("never puts two questions from the same topic back to back when it can avoid it", () => {
    const topicOf = (id: string) => id.split("-")[0];
    for (const seed of [1, 2, 3, 4, 5]) {
      const ids = selectExamQuestions(pool, seed);
      for (let i = 1; i < ids.length; i++) expect(topicOf(ids[i])).not.toBe(topicOf(ids[i - 1]));
    }
  });

  it("is stable for a seed", () => {
    expect(selectExamQuestions(pool, seedFrom("u1:2026-11-30"))).toEqual(selectExamQuestions(pool, seedFrom("u1:2026-11-30")));
  });

  it("copes with a small or single-topic pool", () => {
    expect(selectExamQuestions(make("only", 7, 0.5), 1)).toHaveLength(7);
    expect(selectExamQuestions([], 1)).toEqual([]);
  });
});

describe("scoreExam", () => {
  it("counts unanswered as wrong and lists the weakest topic first", () => {
    const s = scoreExam([
      { topic: "A", correct: true },
      { topic: "A", correct: true },
      { topic: "B", correct: false },
      { topic: "B", correct: null },
      { topic: "B", correct: true },
    ]);
    expect(s).toMatchObject({ correct: 3, total: 5, score: 0.6 });
    expect(s.breakdown[0]).toEqual({ topic: "B", correct: 1, total: 3 });
  });
});
