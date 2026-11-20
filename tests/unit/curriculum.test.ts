import { describe, expect, it } from "vitest";
import { CURRICULUM, SYSTEMS, TOPIC_RELATIONS, parseTopic } from "@/server/curriculum/seed-data";

const allTopics = CURRICULUM.flatMap((s) => s.specialties.flatMap((sp) => sp.topics));
const topicSlugs = new Set(allTopics.map((t) => t.slug));
const systemSlugs = new Set<string>(SYSTEMS.map(([slug]) => slug));

describe("curriculum seed data", () => {
  it("has the three major postings plus previous postings", () => {
    const major = CURRICULUM.filter((s) => s.isMajor).map((s) => s.slug);
    expect(major).toEqual(["medicine", "surgery", "community-medicine"]);
    for (const slug of ["paediatrics", "obstetrics-gynaecology", "orthopaedics", "ophthalmology", "psychiatry", "radiology"]) {
      expect(CURRICULUM.some((s) => s.slug === slug && !s.isMajor)).toBe(true);
    }
  });

  it("includes Medicine I/II and Surgery I/II", () => {
    const postings = CURRICULUM.flatMap((s) => s.postings.map((p) => p.name));
    expect(postings).toEqual(expect.arrayContaining(["Medicine I", "Medicine II", "Surgery I", "Surgery II"]));
  });

  it("uses globally unique subject, posting and topic slugs", () => {
    const subjects = CURRICULUM.map((s) => s.slug);
    const postings = CURRICULUM.flatMap((s) => s.postings.map((p) => p.slug));
    expect(new Set(subjects).size).toBe(subjects.length);
    expect(new Set(postings).size).toBe(postings.length);
    expect(topicSlugs.size).toBe(allTopics.length);
  });

  it("only references postings that belong to the same subject", () => {
    for (const subject of CURRICULUM) {
      const own = new Set(subject.postings.map((p) => p.slug));
      for (const sp of subject.specialties) for (const p of sp.postings) expect(own.has(p), `${sp.slug} → ${p}`).toBe(true);
    }
  });

  it("only references known systems", () => {
    for (const t of allTopics) if (t.system) expect(systemSlugs.has(t.system), t.slug).toBe(true);
  });

  it("has relations between existing, distinct topics", () => {
    for (const [from, to] of TOPIC_RELATIONS) {
      expect(topicSlugs.has(from), from).toBe(true);
      expect(topicSlugs.has(to), to).toBe(true);
      expect(from).not.toBe(to);
    }
  });

  it("has no prerequisite cycles", () => {
    const edges = new Map<string, string[]>();
    for (const [from, to, kind] of TOPIC_RELATIONS) if (kind === "prerequisite") edges.set(from, [...(edges.get(from) ?? []), to]);
    const visiting = new Set<string>();
    const done = new Set<string>();
    const visit = (n: string): void => {
      if (done.has(n)) return;
      expect(visiting.has(n), `cycle at ${n}`).toBe(false);
      visiting.add(n);
      for (const m of edges.get(n) ?? []) visit(m);
      visiting.delete(n);
      done.add(n);
    };
    for (const n of edges.keys()) visit(n);
  });

  it("covers every posting with specialties that each contain topics", () => {
    for (const subject of CURRICULUM) {
      expect(subject.specialties.length, subject.slug).toBeGreaterThan(0);
      for (const spec of subject.specialties) expect(spec.topics.length, spec.slug).toBeGreaterThan(0);
    }
    for (const slug of ["ent", "dermatology", "anaesthesia", "pathology", "pharmacology", "basic-sciences"]) {
      expect(CURRICULUM.some((s) => s.slug === slug), slug).toBe(true);
    }
  });

  it("uses unique specialty slugs within each subject", () => {
    for (const subject of CURRICULUM) {
      const slugs = subject.specialties.map((sp) => sp.slug);
      expect(new Set(slugs).size, subject.slug).toBe(slugs.length);
    }
  });

  it("only uses valid difficulties and slug format", () => {
    for (const t of allTopics) {
      expect(t.difficulty, t.slug).toBeGreaterThanOrEqual(1);
      expect(t.difficulty, t.slug).toBeLessThanOrEqual(5);
      expect(t.slug, t.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });
});

describe("parseTopic", () => {
  it("applies defaults and flags in any order", () => {
    expect(parseTopic("a-b|A B", { system: "renal" })).toEqual({ slug: "a-b", title: "A B", system: "renal", template: "clinical", difficulty: 3 });
    expect(parseTopic("x|X|4|@eye|skills", { system: "renal", template: "community" })).toEqual({
      slug: "x", title: "X", system: "eye", template: "skills", difficulty: 4,
    });
  });

  it("rejects unknown flags and missing titles", () => {
    expect(() => parseTopic("x|X|banana")).toThrow(/Unknown flag/);
    expect(() => parseTopic("x")).toThrow(/Bad topic row/);
  });
});
