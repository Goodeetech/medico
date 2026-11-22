import { describe, expect, it } from "vitest";
import { CASES, getCase } from "@/server/clinical/cases";
import { allowedFacts, awardDeterministic, CRITICAL_CAP, examine, investigate, scoreEncounter, validateCase } from "@/server/clinical/engine";

const c = getCase("rif-pain-young-woman")!;
const keys = (fs: { key: string }[]) => fs.map((f) => f.key).sort();

describe("case scripts", () => {
  it.each(CASES.map((x) => [x.slug, x] as const))("%s is structurally valid", (_slug, x) => {
    expect(validateCase(x)).toEqual([]);
  });
  it("use unique slugs", () => {
    expect(new Set(CASES.map((x) => x.slug)).size).toBe(CASES.length);
  });
});

describe("disclosure engine", () => {
  const none = new Set<string>();

  it("an off-topic message reveals nothing new", () => {
    expect(allowedFacts(c, "off_topic", ["lmp"], none)).toEqual([]);
    expect(allowedFacts(c, "introduction", [], none)).toEqual([]);
  });

  it("an open question about the complaint reveals volunteered + open history facts, never specific ones", () => {
    const got = keys(allowedFacts(c, "open_question", [], none));
    expect(got).toContain("pain_onset");
    expect(got).toContain("pain_migration");
    expect(got).not.toContain("lmp");
    expect(got).not.toContain("anorexia");
  });

  it("a specific question reveals exactly what was asked", () => {
    expect(keys(allowedFacts(c, "specific_question", ["lmp"], none))).toEqual(["lmp"]);
    expect(keys(allowedFacts(c, "specific_question", ["anorexia", "nausea_vomiting"], none))).toEqual(["anorexia", "nausea_vomiting"]);
  });

  it("ignores keys that don't exist in the case", () => {
    expect(allowedFacts(c, "specific_question", ["made_up_key"], none)).toEqual([]);
  });

  it("never reveals specific facts that weren't asked, even if already revealed elsewhere", () => {
    const got = keys(allowedFacts(c, "specific_question", ["urinary"], new Set(["lmp"])));
    expect(got).toEqual(["urinary"]);
  });
});

describe("examination & investigations come from the case script", () => {
  it("returns scripted findings, or a normal default", () => {
    expect(examine(c, "abdominal").some((f) => /McBurney/.test(f.finding))).toBe(true);
    expect(examine(c, "neurological")[0].abnormal).toBe(false);
  });
  it("returns scripted results, catalogue defaults, or null for unknown codes", () => {
    expect(investigate(c, "urine_hcg")?.result).toBe("Negative.");
    expect(investigate(c, "cxr")?.abnormal).toBe(false);
    expect(investigate(c, "not_a_test")).toBeNull();
  });
});

describe("scoring", () => {
  const log = {
    revealedFacts: new Set(["pain_migration", "lmp"]),
    examined: new Set(["abdominal" as const]),
    investigations: new Set(["fbc"]),
    turns: new Set(["introduction" as const]),
  };

  it("awards deterministic items from the log and leaves judged items to the judge", () => {
    expect(awardDeterministic(c.rubric.find((r) => r.id === "migration")!, log)).toBe(true);
    expect(awardDeterministic(c.rubric.find((r) => r.id === "hcg")!, log)).toBe(false);
    expect(awardDeterministic(c.rubric.find((r) => r.id === "ddx")!, log)).toBeNull();
  });

  it("caps the score when a critical item is missed", () => {
    const allButHcg = new Map(c.rubric.map((r) => [r.id, r.id !== "hcg"]));
    const s = scoreEncounter(c.rubric, allButHcg);
    expect(s.raw).toBeGreaterThan(0.8);
    expect(s.score).toBe(CRITICAL_CAP);
    expect(s.missedCritical.map((r) => r.id)).toEqual(["hcg"]);
  });

  it("scores 100% when everything is awarded, with per-domain totals", () => {
    const all = new Map(c.rubric.map((r) => [r.id, true]));
    const s = scoreEncounter(c.rubric, all);
    expect(s.score).toBe(1);
    expect(s.domains.get("safety")?.got).toBe(s.domains.get("safety")?.total);
  });
});

describe("examiner evidence quotes", () => {
  // Same normalisation the repository uses before checking a quote is the student's own words.
  const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const student = norm("Acute appendicitis. Differentials: ectopic pregnancy (pregnancy test negative), ovarian cyst torsion.");
  it("accepts a quote that differs only in punctuation", () => {
    expect(student.includes(norm("Acute appendicitis — Differentials: ectopic pregnancy"))).toBe(true);
    expect(student.includes(norm("ectopic pregnancy pregnancy test negative"))).toBe(true);
  });
  it("rejects words the student never wrote", () => {
    expect(student.includes(norm("urgent laparotomy"))).toBe(false);
  });
});

describe("multi-purpose messages", () => {
  it("picks the turn that governs disclosure", async () => {
    const { primaryTurn } = await import("@/server/clinical/engine");
    expect(primaryTurn(["introduction", "consent"])).toBe("consent");
    expect(primaryTurn(["introduction", "consent", "open_question"])).toBe("open_question");
    expect(primaryTurn(["open_question", "specific_question"])).toBe("specific_question");
    expect(primaryTurn([])).toBe("off_topic");
  });
});
