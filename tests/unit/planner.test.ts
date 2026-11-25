import { describe, expect, it } from "vitest";
import { buildDailyPlan, examBoost, subjectWeight, type LessonInput } from "@/server/learning/planner";

const lesson = (slug: string, subjectSlug: string, passed = 0, total = 5): LessonInput => ({
  slug,
  title: slug,
  subjectSlug,
  subjectName: subjectSlug,
  total,
  passed,
});

const postings = [
  { subjectSlug: "community-medicine", isMajor: true, status: "current" as const },
  { subjectSlug: "medicine", isMajor: true, status: null },
  { subjectSlug: "surgery", isMajor: true, status: "upcoming" as const },
  { subjectSlug: "paediatrics", isMajor: false, status: "completed" as const },
];

describe("planner weights", () => {
  it("current posting > upcoming finals > completed postings", () => {
    expect(subjectWeight("community-medicine", postings)).toBe(1);
    expect(subjectWeight("medicine", postings)).toBe(0.9);
    expect(subjectWeight("surgery", postings)).toBe(0.9);
    expect(subjectWeight("paediatrics", postings)).toBe(0.3);
  });

  it("a subject-less exam (Final MB) boosts every subject; boost grows as it approaches", () => {
    expect(examBoost("surgery", [{ subjectSlug: null, daysLeft: 3 }])).toBeGreaterThan(2.5);
    expect(examBoost("surgery", [{ subjectSlug: null, daysLeft: 60 }])).toBeLessThan(1.1);
    expect(examBoost("surgery", [{ subjectSlug: "medicine", daysLeft: 3 }])).toBe(1);
    expect(examBoost("surgery", [{ subjectSlug: null, daysLeft: -1 }])).toBe(1);
  });
});

describe("daily plan", () => {
  it("puts due reviews first but caps them at half the time", () => {
    const plan = buildDailyPlan({ minutes: 30, dueCount: 200, lessons: [lesson("hf", "medicine")], postings, exams: [] });
    expect(plan.items[0].kind).toBe("review");
    expect(plan.items[0].minutes).toBeLessThanOrEqual(15);
    expect(plan.items.some((i) => i.kind === "lesson")).toBe(true);
  });

  it("never exceeds the available time and never plans finished lessons", () => {
    const plan = buildDailyPlan({
      minutes: 20,
      dueCount: 0,
      lessons: [lesson("done", "medicine", 5, 5), lesson("hf", "medicine"), lesson("aki", "medicine")],
      postings,
      exams: [],
    });
    expect(plan.plannedMinutes).toBeLessThanOrEqual(20);
    expect(plan.items.every((i) => !i.href.endsWith("/done"))).toBe(true);
  });

  it("keeps the day to at most two topics", () => {
    const plan = buildDailyPlan({
      minutes: 120,
      dueCount: 0,
      lessons: ["a", "b", "c", "d"].map((s) => lesson(s, "medicine")),
      postings,
      exams: [],
    });
    expect(plan.items.filter((i) => i.kind === "lesson")).toHaveLength(2);
  });

  it("prefers finishing a started topic and the current posting", () => {
    const plan = buildDailyPlan({
      minutes: 7,
      dueCount: 0,
      lessons: [lesson("fresh-med", "medicine"), lesson("started-med", "medicine", 2), lesson("cm", "community-medicine")],
      postings,
      exams: [],
    });
    const first = plan.items[0];
    expect(first.kind === "lesson" && first.href).toBe("/study/started-med");
  });

  it("plans nothing when there is nothing to do", () => {
    expect(buildDailyPlan({ minutes: 30, dueCount: 0, lessons: [], postings, exams: [] }).items).toEqual([]);
  });
});

describe("buildDailyPlan: 24-hour checks", () => {
  it("puts due checks first and caps them", () => {
    const checks = Array.from({ length: 5 }, (_, i) => ({ title: `T${i}`, href: `/check/${i}` }));
    const plan = buildDailyPlan({ minutes: 30, dueCount: 10, lessons: [lesson("hf", "medicine")], postings, exams: [], checks });
    expect(plan.items.slice(0, 3).every((i) => i.kind === "check")).toBe(true);
    expect(plan.items.filter((i) => i.kind === "check")).toHaveLength(3);
    expect(plan.items[3].kind).toBe("review");
  });
});

