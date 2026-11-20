import { describe, expect, it } from "vitest";
import { nextExam, postingProgress, setupChecklist, type PostingInput } from "@/server/learning/setup-status";

const posting = (over: Partial<PostingInput> = {}): PostingInput => ({
  postingName: "Surgery I",
  subjectName: "Surgery",
  isMajor: true,
  status: null,
  startDate: null,
  endDate: null,
  ...over,
});

describe("setupChecklist", () => {
  it("is incomplete for a new user", () => {
    const steps = setupChecklist({ displayName: null, postings: [posting()], exams: [] });
    expect(steps.every((s) => !s.done)).toBe(true);
  });

  it("requires a *current* posting, not just any status", () => {
    const steps = setupChecklist({ displayName: "Ada", postings: [posting({ status: "completed" })], exams: [] });
    expect(steps.find((s) => s.key === "postings")?.done).toBe(false);
  });

  it("is complete once name, current posting and an exam exist", () => {
    const steps = setupChecklist({
      displayName: "Ada",
      postings: [posting({ status: "current" })],
      exams: [{ title: "Surgery exam", examDate: "2026-12-10", subjectName: "Surgery" }],
    });
    expect(steps.every((s) => s.done)).toBe(true);
  });
});

describe("nextExam", () => {
  const today = new Date("2026-11-20T10:00:00Z");
  it("picks the soonest exam that is today or later", () => {
    const exam = nextExam(
      [
        { title: "Past", examDate: "2026-11-01", subjectName: null },
        { title: "Later", examDate: "2027-01-15", subjectName: null },
        { title: "Soon", examDate: "2026-12-01", subjectName: null },
      ],
      today,
    );
    expect(exam?.title).toBe("Soon");
    expect(exam?.daysLeft).toBe(11);
  });

  it("counts an exam today as 0 days", () => {
    expect(nextExam([{ title: "Today", examDate: "2026-11-20", subjectName: null }], today)?.daysLeft).toBe(0);
  });

  it("returns null when there are no upcoming exams", () => {
    expect(nextExam([], today)).toBeNull();
  });
});

describe("postingProgress", () => {
  it("returns null without both dates", () => {
    expect(postingProgress(posting({ startDate: "2026-11-01" }), new Date())).toBeNull();
  });

  it("is clamped to 0–1", () => {
    const p = posting({ startDate: "2026-11-01", endDate: "2026-11-11" });
    expect(postingProgress(p, new Date("2026-11-06T00:00:00Z"))).toBeCloseTo(0.5);
    expect(postingProgress(p, new Date("2026-10-01T00:00:00Z"))).toBe(0);
    expect(postingProgress(p, new Date("2027-01-01T00:00:00Z"))).toBe(1);
  });
});
