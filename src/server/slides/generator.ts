import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, between, eq, inArray, isNull, lt, or } from "drizzle-orm";
import { z } from "zod";
import { AiBudgetError, generateStructured } from "@/server/ai/client";
import { MODELS } from "@/server/ai/models";
import { db } from "@/server/db/client";
import { fitRanges } from "./parts";
import { deckParts, flashcards, lessonSections, lessons, questionOptions, questions, slideDecks, slidePages, specialties, subjects, topics } from "@/server/db/schema";

/* ─────────────── Output contract ─────────────── */

const optionJson = {
  type: "object",
  additionalProperties: false,
  required: ["text", "correct", "rationale"],
  properties: { text: { type: "string" }, correct: { type: "boolean" }, rationale: { type: "string" } },
};
const questionJson = {
  type: "object",
  additionalProperties: false,
  required: ["tier", "stem", "options", "explanation"],
  properties: { tier: { type: "integer", enum: [1, 2, 3] }, stem: { type: "string" }, options: { type: "array", items: optionJson }, explanation: { type: "string" } },
};
function jsonSchema(topicSlugs: string[]) {
  return {
    type: "object",
    additionalProperties: false,
    required: ["title", "topic_slug", "intro", "sections", "flashcards", "boss", "concerns"],
    properties: {
      title: { type: "string" },
      topic_slug: { type: "string", enum: topicSlugs },
      intro: { type: "string" },
      sections: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["title", "slide_from", "slide_to", "body", "checkpoint"],
          properties: { title: { type: "string" }, slide_from: { type: "integer" }, slide_to: { type: "integer" }, body: { type: "string" }, checkpoint: { type: "array", items: questionJson } },
        },
      },
      flashcards: { type: "array", items: { type: "object", additionalProperties: false, required: ["front", "back"], properties: { front: { type: "string" }, back: { type: "string" } } } },
      boss: { type: "array", items: questionJson },
      concerns: { type: "array", items: { type: "object", additionalProperties: false, required: ["slide", "note"], properties: { slide: { type: "integer" }, note: { type: "string" } } } },
    },
  };
}

const option = z.object({ text: z.string().min(1), correct: z.boolean(), rationale: z.string().min(1) });
const question = z
  .object({ tier: z.union([z.literal(1), z.literal(2), z.literal(3)]), stem: z.string().min(10), options: z.array(option).length(4), explanation: z.string().min(10) })
  .refine((q) => q.options.filter((o) => o.correct).length === 1, "each question needs exactly one correct option");
const output = z.object({
  title: z.string().min(3).max(120),
  topic_slug: z.string(),
  intro: z.string().min(10),
  sections: z
    .array(
      z
        .object({ title: z.string().min(3), slide_from: z.number().int(), slide_to: z.number().int(), body: z.string().min(150), checkpoint: z.array(question).min(3).max(4) })
        .refine((s) => s.checkpoint.some((q) => q.tier >= 2), "each section needs a why/mechanism question"),
    )
    .min(2)
    .max(7),
  flashcards: z.array(z.object({ front: z.string().min(3), back: z.string().min(1) })).min(4).max(14),
  boss: z.array(question).max(2),
  concerns: z.array(z.object({ slide: z.number().int(), note: z.string().min(5) })).max(8),
});

const SYSTEM = `You are an expert medical lecturer taking a final-year MBBS student in Nigeria through THEIR OWN lecture slides, so they never have to re-read them.

Your job: teach exactly what these slides cover, in the slides' order, so the student truly understands it. This is not a general lesson on the topic.

How to teach each group of slides (a "section" covers 1–5 consecutive slides about one idea):
- Start in plain English, then give the proper medical/public-health explanation.
- Explain the WHY behind each point (mechanism, rationale, how it links to practice), then the exam traps.
- Expand terse bullet points into clear explanations. Keep the slide's own terms, lists and classifications so the student recognises them in the exam.
- Numbers (schedules, doses, rates, targets, formulas): you MAY repeat numbers that appear on the slides, and say they are from the slides. NEVER add a number that is not on the slides. Where a calculation is on the slides, work through it step by step.
- Add Nigerian context only where the slides imply it or it is standard knowledge; never invent statistics, years or citations.
- Lines starting with "[Figure]" describe a diagram, table, chart or picture on that slide (read from the image). Teach them exactly like the slide's text; numbers in them count as slide numbers.
- If a slide has no teachable content (title page, "thank you", references, outline), fold it into a neighbouring section; every slide in the range must belong to exactly one section, in order, with no gaps or overlaps.
- Section body: 120–280 words. Formatting allowed: paragraphs, **bold** key terms, "- " bullets, "1. " numbered lists, "### " sub-headings. No tables, links or HTML.

Questions (how the student proves understanding before moving on):
- Each section: 3 checkpoint MCQs (4 options, exactly ONE correct) answerable from what you taught. At least one is tier 2 (why/mechanism); others tier 1 (recall) or tier 3 (application). Plausible distractors, no "all/none of the above", a one-sentence rationale per option, vary the correct position.
- Boss: 1–2 tier-3 scenario questions integrating this part (0 if the slides are purely definitional).
- Flashcards: 6–12 high-yield cards from the slides (front = cue/question, back = short answer).

Concerns: if a slide states something that clearly contradicts standard textbooks or current WHO/Nigerian guidance, add {slide, note} saying what the slide says and what standard texts say, briefly. Teach the slide's content but mention the discrepancy in the section. Only flag clear factual errors (a wrong formula, value, cause, drug or recommendation); most decks have none. Never flag simplifications, shorthand definitions commonly used in undergraduate teaching, typos or style.

topic_slug: choose the curriculum topic that best matches this part. title: a short title for this part (e.g. "Measures of disease frequency").`;

/* ─────────────── Writing a lesson (pure inputs → validated content) ─────────────── */

export type WriteInput = {
  deckTitle: string;
  subject: string;
  slideFrom: number;
  slideTo: number;
  slideCount: number;
  pages: { n: number; text: string }[];
  topics: { slug: string; title: string }[];
};
export type LessonContent = z.infer<typeof output>;

const slidesBlock = (pages: { n: number; text: string }[]) => pages.map((p) => `--- Slide ${p.n} ---\n${p.text || "(no text on this slide)"}`).join("\n\n");
const header = (i: WriteInput) => `Lecture: ${i.deckTitle} (${i.subject})`;
const rangeRule = (i: WriteInput) =>
  `This part: slides ${i.slideFrom}–${i.slideTo} of ${i.slideCount}. Sections must cover exactly slides ${i.slideFrom}–${i.slideTo}, in order, no gaps or overlaps.`;
const topicList = (i: WriteInput) => `Curriculum topics (slug: title):\n${i.topics.map((t) => `${t.slug}: ${t.title}`).join("\n")}`;

/** One call writes the whole lesson (about 70 s for 15–20 slides). */
export async function writeLessonSingle(userId: string, i: WriteInput): Promise<LessonContent> {
  return generateStructured({
    userId,
    feature: "slide_lesson",
    model: MODELS.reasoning,
    name: "slide_lesson",
    jsonSchema: jsonSchema(i.topics.map((t) => t.slug)),
    schema: output,
    messages: [
      { role: "system", content: SYSTEM },
      { role: "user", content: [header(i), rangeRule(i), topicList(i), `Slides:\n\n${slidesBlock(i.pages)}`].join("\n\n") },
    ],
  });
}

// Parallel path: a quick plan, then every section (and the flashcards/boss) written at the same time,
// each with the SAME teaching rules (SYSTEM). The combined result must pass the same `output` schema.
const planJson = (topicSlugs: string[]) => ({
  type: "object",
  additionalProperties: false,
  required: ["title", "topic_slug", "intro", "sections"],
  properties: {
    title: { type: "string" },
    topic_slug: { type: "string", enum: topicSlugs },
    intro: { type: "string" },
    sections: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "slide_from", "slide_to", "focus"],
        properties: { title: { type: "string" }, slide_from: { type: "integer" }, slide_to: { type: "integer" }, focus: { type: "string" } },
      },
    },
  },
});
const planSchema = z.object({
  title: z.string().min(3).max(120),
  topic_slug: z.string(),
  intro: z.string().min(10),
  sections: z.array(z.object({ title: z.string().min(3), slide_from: z.number().int(), slide_to: z.number().int(), focus: z.string() })).min(2).max(7),
});
const concernJson = { type: "object", additionalProperties: false, required: ["slide", "note"], properties: { slide: { type: "integer" }, note: { type: "string" } } };
const sectionJson = {
  type: "object",
  additionalProperties: false,
  required: ["body", "checkpoint", "concerns"],
  properties: { body: { type: "string" }, checkpoint: { type: "array", items: questionJson }, concerns: { type: "array", items: concernJson } },
};
const sectionSchema = z.object({
  body: z.string().min(150),
  checkpoint: z.array(question).min(3).max(4).refine((qs) => qs.some((q) => q.tier >= 2), "each section needs a why/mechanism question"),
  concerns: z.array(z.object({ slide: z.number().int(), note: z.string().min(5) })).max(4),
});
const extrasJson = {
  type: "object",
  additionalProperties: false,
  required: ["flashcards", "boss"],
  properties: {
    flashcards: { type: "array", items: { type: "object", additionalProperties: false, required: ["front", "back"], properties: { front: { type: "string" }, back: { type: "string" } } } },
    boss: { type: "array", items: questionJson },
  },
};
const extrasSchema = z.object({
  flashcards: z.array(z.object({ front: z.string().min(3), back: z.string().min(1) })).min(4).max(14),
  boss: z.array(question).max(2),
});

/** Plan, then write every section in parallel (target: well under half the single-call time). */
export async function writeLessonParallel(userId: string, i: WriteInput): Promise<LessonContent> {
  const plan = await generateStructured({
    userId,
    feature: "slide_lesson_plan",
    model: MODELS.reasoning,
    reasoningEffort: "low",
    name: "slide_lesson_plan",
    jsonSchema: planJson(i.topics.map((t) => t.slug)),
    schema: planSchema,
    messages: [
      { role: "system", content: SYSTEM },
      {
        role: "user",
        content: [
          header(i),
          rangeRule(i),
          topicList(i),
          "TASK: plan this lesson only. Give title, topic_slug and intro, and split the slides into 2–7 sections (1–5 consecutive slides about one idea each, covering every slide in order). For each section give its title and a one-sentence focus saying what it must teach. Do not write the sections.",
          `Slides:\n\n${slidesBlock(i.pages)}`,
        ].join("\n\n"),
      },
    ],
  });
  const sections = fitRanges(plan.sections, i.slideFrom, i.slideTo);
  const outline = sections.map((s, k) => `${k + 1}. ${s.title} (slides ${s.slide_from}–${s.slide_to}): ${s.focus}`).join("\n");

  const writeSection = (s: (typeof sections)[number], k: number) =>
    generateStructured({
      userId,
      feature: "slide_lesson_section",
      model: MODELS.reasoning,
      name: "slide_lesson_section",
      jsonSchema: sectionJson,
      schema: sectionSchema,
      messages: [
        { role: "system", content: SYSTEM },
        {
          role: "user",
          content: [
            header(i),
            `The lesson is taught in these sections (other sections are written separately; don't teach their content, but you may refer to them briefly):\n${outline}`,
            `TASK: write section ${k + 1} only, "${s.title}", covering slides ${s.slide_from}–${s.slide_to}. Focus: ${s.focus}`,
            "Return its body and 3 checkpoint questions (same rules as above). In concerns, list clear factual errors on THESE slides only (usually none), and mention any such discrepancy in the body.",
            `Slides for this section:\n\n${slidesBlock(i.pages.filter((p) => p.n >= s.slide_from && p.n <= s.slide_to))}`,
          ].join("\n\n"),
        },
      ],
    });

  const [written, extras] = await Promise.all([
    Promise.all(sections.map(writeSection)),
    generateStructured({
      userId,
      feature: "slide_lesson_extras",
      model: MODELS.reasoning,
      name: "slide_lesson_extras",
      jsonSchema: extrasJson,
      schema: extrasSchema,
      messages: [
        { role: "system", content: SYSTEM },
        {
          role: "user",
          content: [header(i), `Sections:\n${outline}`, "TASK: write only the flashcards (6–12) and the boss questions (1–2 tier-3 scenarios, or none if the slides are purely definitional) for the whole part.", `Slides:\n\n${slidesBlock(i.pages)}`].join("\n\n"),
        },
      ],
    }),
  ]);

  // Same contract as the single call: the combined lesson must pass the same schema.
  return output.parse({
    title: plan.title,
    topic_slug: plan.topic_slug,
    intro: plan.intro,
    sections: sections.map((s, k) => ({ title: s.title, slide_from: s.slide_from, slide_to: s.slide_to, body: written[k].body, checkpoint: written[k].checkpoint })),
    flashcards: extras.flashcards,
    boss: extras.boss,
    concerns: written.flatMap((w, k) => w.concerns.filter((c) => c.slide >= sections[k].slide_from && c.slide <= sections[k].slide_to)).slice(0, 8),
  });
}

/**
 * Measured on the same 8-slide deck: single call 101 s / 6.2¢; parallel 47 s / 9.0¢, same structure,
 * same error caught, no repetition. So the parallel writer is used only when the student is waiting
 * (`fast`), and falls back to the single call if any of its steps fails.
 */
async function writeLesson(userId: string, input: WriteInput, fast: boolean): Promise<LessonContent> {
  if (!fast) return writeLessonSingle(userId, input);
  try {
    return await writeLessonParallel(userId, input);
  } catch (err) {
    if (err instanceof AiBudgetError) throw err;
    console.warn("parallel lesson writing failed; falling back to a single call", err);
    return writeLessonSingle(userId, input);
  }
}

/* ─────────────── Generation ─────────────── */

const STALE_MS = 6 * 60_000;

export type GenerateResult = { status: "ready" | "busy"; lessonId: string | null };

/**
 * Write the lesson for one part of a deck (once). The part is claimed with a conditional update
 * first, so a double tap or a second tab can't pay for the same lesson twice.
 */
export async function generateDeckPart(userId: string, deckId: string, partNo: number, opts: { fast?: boolean } = {}): Promise<GenerateResult> {
  const staleBefore = new Date(Date.now() - STALE_MS);
  const [claimed] = await db
    .update(deckParts)
    .set({ status: "generating" })
    .where(
      and(
        eq(deckParts.deckId, deckId),
        eq(deckParts.partNo, partNo),
        eq(deckParts.userId, userId),
        or(inArray(deckParts.status, ["pending", "failed"]), and(eq(deckParts.status, "generating"), lt(deckParts.updatedAt, staleBefore))),
      ),
    )
    .returning();
  if (!claimed) {
    const [part] = await db
      .select({ status: deckParts.status, lessonId: deckParts.lessonId })
      .from(deckParts)
      .where(and(eq(deckParts.deckId, deckId), eq(deckParts.partNo, partNo), eq(deckParts.userId, userId)));
    if (!part) throw new Error("Unknown part");
    return { status: part.status === "ready" ? "ready" : "busy", lessonId: part.lessonId };
  }

  try {
    const [deck] = await db.select().from(slideDecks).where(and(eq(slideDecks.id, deckId), eq(slideDecks.userId, userId)));
    if (!deck) throw new Error("Unknown deck");
    const [pages, topicRows] = await Promise.all([
      db
        .select({ n: slidePages.n, text: slidePages.text })
        .from(slidePages)
        .where(and(eq(slidePages.deckId, deckId), between(slidePages.n, claimed.slideFrom, claimed.slideTo)))
        .orderBy(asc(slidePages.n)),
      db
        .select({ id: topics.id, slug: topics.slug, title: topics.title, subject: subjects.name })
        .from(topics)
        .innerJoin(specialties, eq(topics.specialtyId, specialties.id))
        .innerJoin(subjects, eq(specialties.subjectId, subjects.id))
        .where(and(eq(subjects.id, deck.subjectId), isNull(topics.ownerId))),
    ]);
    if (topicRows.length === 0) throw new Error("Subject has no topics");

    const model = MODELS.reasoning;
    const input: WriteInput = {
      deckTitle: deck.title,
      subject: topicRows[0].subject,
      slideFrom: claimed.slideFrom,
      slideTo: claimed.slideTo,
      slideCount: deck.slideCount,
      pages,
      topics: topicRows.map((t) => ({ slug: t.slug, title: t.title })),
    };
    const out = await writeLesson(userId, input, opts.fast ?? true);

    const topic = topicRows.find((t) => t.slug === out.topic_slug) ?? topicRows[0];
    const sections = fitRanges(out.sections, claimed.slideFrom, claimed.slideTo);
    const concerns = out.concerns.filter((c) => c.slide >= claimed.slideFrom && c.slide <= claimed.slideTo);

    const lessonId = randomUUID();
    await db.transaction(async (tx) => {
      await tx.insert(lessons).values({ id: lessonId, topicId: topic.id, version: 1, status: "ai_draft", intro: out.intro, generatedByModel: model, ownerId: userId });
      const sectionIds = sections.map(() => randomUUID());
      await tx.insert(lessonSections).values(
        sections.map((s, i) => ({ id: sectionIds[i], lessonId, seq: i, kind: "slides", title: s.title, bodyMd: s.body, slideFrom: s.slide_from, slideTo: s.slide_to })),
      );
      const qRows: (typeof questions.$inferInsert)[] = [];
      const oRows: (typeof questionOptions.$inferInsert)[] = [];
      const addQ = (sectionId: string | null, q: z.infer<typeof question>) => {
        const id = randomUUID();
        qRows.push({ id, topicId: topic.id, lessonId, lessonSectionId: sectionId, type: q.tier === 3 ? "vignette" : "mcq", tier: q.tier, stem: q.stem, explanation: q.explanation, difficulty: q.tier === 3 ? 4 : 3, status: "ai_draft", generatedByModel: model, ownerId: userId });
        q.options.forEach((o, k) => oRows.push({ id: randomUUID(), questionId: id, label: String.fromCharCode(65 + k), text: o.text, isCorrect: o.correct, rationale: o.rationale, sortOrder: k }));
      };
      sections.forEach((s, i) => s.checkpoint.forEach((q) => addQ(sectionIds[i], q)));
      out.boss.filter((q) => q.tier === 3).forEach((q) => addQ(null, q));
      await tx.insert(questions).values(qRows);
      await tx.insert(questionOptions).values(oRows);
      await tx.insert(flashcards).values(out.flashcards.map((c) => ({ topicId: topic.id, lessonId, front: c.front, back: c.back, status: "ai_draft" as const, generatedByModel: model, ownerId: userId })));
      await tx
        .update(deckParts)
        .set({ status: "ready", lessonId, title: out.title, concerns })
        .where(and(eq(deckParts.deckId, deckId), eq(deckParts.partNo, partNo), eq(deckParts.userId, userId)));
    });
    return { status: "ready", lessonId };
  } catch (err) {
    await db
      .update(deckParts)
      .set({ status: "failed" })
      .where(and(eq(deckParts.deckId, deckId), eq(deckParts.partNo, partNo), eq(deckParts.userId, userId)));
    throw err;
  }
}

/**
 * Write a lesson ahead of time, in the background, so it is ready when the student opens it.
 * Only touches a part that is still "pending" (never retries a failed one by itself) and never throws.
 */
export async function prewriteDeckPart(userId: string, deckId: string, partNo: number, opts: { fast?: boolean } = {}): Promise<void> {
  try {
    const [part] = await db
      .select({ status: deckParts.status })
      .from(deckParts)
      .where(and(eq(deckParts.deckId, deckId), eq(deckParts.partNo, partNo), eq(deckParts.userId, userId)));
    if (part?.status !== "pending") return;
    await generateDeckPart(userId, deckId, partNo, { fast: opts.fast ?? false });
  } catch (err) {
    console.error("background lesson writing failed", { deckId, partNo }, err);
  }
}
