import "server-only";
import { and, eq, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { stableId } from "@/server/content/ids";
import type { ContentLesson } from "@/server/content/types";
import { db } from "@/server/db/client";
import { flashcards, lessonSections, lessons, questionOptions, questions, specialties, subjects, topicRelations, topics } from "@/server/db/schema";
import { generateStructured } from "./client";
import { MODELS } from "./models";

/* ─────────────── Output contract (provider-enforced JSON schema + zod re-check) ─────────────── */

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
  properties: {
    tier: { type: "integer", enum: [1, 2, 3] },
    stem: { type: "string" },
    options: { type: "array", items: optionJson },
    explanation: { type: "string" },
  },
};
const LESSON_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["intro", "sections", "flashcards", "boss"],
  properties: {
    intro: { type: "string" },
    sections: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["kind", "title", "body", "checkpoint"],
        properties: { kind: { type: "string" }, title: { type: "string" }, body: { type: "string" }, checkpoint: { type: "array", items: questionJson } },
      },
    },
    flashcards: {
      type: "array",
      items: { type: "object", additionalProperties: false, required: ["front", "back"], properties: { front: { type: "string" }, back: { type: "string" } } },
    },
    boss: { type: "array", items: questionJson },
  },
};

const option = z.object({ text: z.string().min(1), correct: z.boolean(), rationale: z.string().min(1) });
const question = z
  .object({ tier: z.union([z.literal(1), z.literal(2), z.literal(3)]), stem: z.string().min(10), options: z.array(option).length(4), explanation: z.string().min(10) })
  .refine((q) => q.options.filter((o) => o.correct).length === 1, "each question needs exactly one correct option");
export const lessonSchema = z.object({
  intro: z.string().min(10),
  sections: z
    .array(
      z
        .object({ kind: z.string().min(1), title: z.string().min(3), body: z.string().min(200), checkpoint: z.array(question).min(3).max(4) })
        .refine((s) => s.checkpoint.some((q) => q.tier >= 2), "each section needs a why/mechanism question"),
    )
    .min(3)
    .max(6),
  flashcards: z.array(z.object({ front: z.string().min(3), back: z.string().min(2) })).min(4).max(8),
  boss: z.array(question).min(1).max(2).refine((qs) => qs.every((q) => q.tier === 3), "boss questions are clinical vignettes (tier 3)"),
});

/* ─────────────── Prompt ─────────────── */

const TEMPLATE_GUIDE: Record<string, string> = {
  clinical: "definition/classification → pathophysiology (mechanisms) → clinical presentation → investigations → management principles → complications & exam pearls",
  pharmacology: "mechanism of action → indications → contraindications & cautions → adverse effects → interactions & prescribing considerations",
  radiology: "relevant anatomy → modalities & indications → systematic interpretation → key findings → pitfalls",
  community: "concepts & definitions → epidemiology/calculations (worked examples) → interventions & programmes → Nigerian/WHO context → exam traps",
  skills: "indications & preparation → step-by-step sequence → findings to elicit → interpretation → safety",
  basic_science: "core principles → mechanisms → clinical relevance → common misconceptions",
};

const SYSTEM = `You are an expert medical educator writing for a final-year MBBS student in Nigeria preparing for professional (Final MB) exams and real clinical work.

Write a concise, exam-ready micro-lesson that makes the student UNDERSTAND, not memorise.

Content rules (non-negotiable):
- Medical accuracy first. Use only well-established textbook knowledge (Davidson, Kumar & Clark, Bailey & Love, Park, Nelson and standard specialty texts). If something is uncertain or varies by guideline, leave it out rather than guess.
- NEVER give drug doses, infusion rates or regimens with numbers. Name drug classes and principles only, and say doses come from the Nigerian Standard Treatment Guidelines, the BNF or hospital protocol.
- NEVER invent citations, page numbers, guideline years, statistics you aren't sure of, or quotations.
- Include Nigerian / West African context where it genuinely matters (local epidemiology, common causes, resource-limited practice). Don't force it.
- Explain WHY: link pathophysiology → presentation → investigations → management.

Style:
- Plain English first, then the precise medical term. Short paragraphs. Each section body 120–260 words.
- Formatting allowed in "body": paragraphs, **bold** key terms, "- " bullet lists, "1. " numbered lists, "### " sub-headings. Nothing else (no tables, no links, no HTML).

Questions (this is how the student proves understanding before moving on):
- Each section: 3 checkpoint MCQs (4 options, exactly ONE correct). At least one must be tier 2 (a "why"/mechanism question); others tier 1 (recall) or tier 3 (clinical application).
- Distractors must be plausible and reflect real misconceptions. No "all/none of the above".
- Every option gets a one-sentence rationale explaining why it is right or wrong.
- "explanation" teaches the key point in 1–2 sentences.
- Vary the position of the correct option.
- Boss round: 1–2 tier 3 clinical vignettes integrating the whole topic (realistic Nigerian patient where relevant), testing the safest correct next step.

Flashcards: 5–8 high-yield facts the student must recall instantly (front = question/cue, back = short answer).`;

/* ─────────────── Generation + save ─────────────── */

async function topicContext(topicId: string) {
  const [t] = await db
    .select({ id: topics.id, slug: topics.slug, title: topics.title, template: topics.lessonTemplate, specialty: specialties.name, subject: subjects.name })
    .from(topics)
    .innerJoin(specialties, eq(topics.specialtyId, specialties.id))
    .innerJoin(subjects, eq(specialties.subjectId, subjects.id))
    .where(and(eq(topics.id, topicId), isNull(topics.ownerId)));
  if (!t) return null;
  const related = await db
    .select({ title: topics.title, kind: topicRelations.kind, fromId: topicRelations.fromTopicId })
    .from(topicRelations)
    .innerJoin(topics, or(eq(topics.id, topicRelations.toTopicId), eq(topics.id, topicRelations.fromTopicId)))
    .where(or(eq(topicRelations.fromTopicId, topicId), eq(topicRelations.toTopicId, topicId)));
  const others = related.filter((r) => r.title !== t.title);
  return { ...t, foundations: others.filter((r) => r.kind === "prerequisite" && r.fromId !== topicId).map((r) => r.title), related: others.filter((r) => r.kind !== "prerequisite").map((r) => r.title) };
}

export type GeneratedLessonResult = { status: "created" | "exists"; lessonId: string };

/** Generate (once) and store a catalogue lesson for a topic. Concurrent calls can't create duplicates. */
export async function generateLessonForTopic(userId: string, topicId: string): Promise<GeneratedLessonResult> {
  const existing = await db.select({ id: lessons.id }).from(lessons).where(and(eq(lessons.topicId, topicId), isNull(lessons.ownerId))).limit(1);
  if (existing[0]) return { status: "exists", lessonId: existing[0].id };

  const ctx = await topicContext(topicId);
  if (!ctx) throw new Error("Unknown topic");

  const model = MODELS.reasoning;
  const content = await generateStructured({
    userId,
    feature: "lesson_generation",
    model,
    name: "lesson",
    jsonSchema: LESSON_JSON_SCHEMA,
    schema: lessonSchema,
    messages: [
      { role: "system", content: SYSTEM },
      {
        role: "user",
        content: [
          `Topic: ${ctx.title}`,
          `Course: ${ctx.subject} → ${ctx.specialty}`,
          `Lesson structure to follow (adapt sensibly, 4–5 sections): ${TEMPLATE_GUIDE[ctx.template] ?? TEMPLATE_GUIDE.clinical}`,
          ctx.foundations.length ? `Builds on (assume briefly, don't re-teach): ${ctx.foundations.join(", ")}` : "",
          ctx.related.length ? `Related topics worth contrasting where useful: ${ctx.related.join(", ")}` : "",
        ]
          .filter(Boolean)
          .join("\n"),
      },
    ],
  });

  return saveLesson(ctx.slug, topicId, { topicSlug: ctx.slug, ...content }, model);
}

export async function saveLesson(slug: string, topicId: string, l: ContentLesson, model: string): Promise<GeneratedLessonResult> {
  const lessonId = stableId(`${slug}:lesson:v1`);
  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(lessons)
      .values({ id: lessonId, topicId, version: 1, status: "ai_draft", intro: l.intro, generatedByModel: model })
      .onConflictDoNothing()
      .returning({ id: lessons.id });
    if (!created) return { status: "exists" as const, lessonId };

    const qRows: (typeof questions.$inferInsert)[] = [];
    const oRows: (typeof questionOptions.$inferInsert)[] = [];
    const addQ = (id: string, sectionId: string | null, q: ContentLesson["boss"][number]) => {
      qRows.push({ id, topicId, lessonId, lessonSectionId: sectionId, type: q.tier === 3 ? "vignette" : "mcq", tier: q.tier, stem: q.stem, explanation: q.explanation, difficulty: q.tier === 3 ? 4 : 3, status: "ai_draft", generatedByModel: model });
      q.options.forEach((o, k) => oRows.push({ id: stableId(`${id}:o${k}`), questionId: id, label: String.fromCharCode(65 + k), text: o.text, isCorrect: Boolean(o.correct), rationale: o.rationale, sortOrder: k }));
    };

    await tx.insert(lessonSections).values(
      l.sections.map((s, i) => ({ id: stableId(`${slug}:section:${i}`), lessonId, seq: i, kind: s.kind, title: s.title, bodyMd: s.body })),
    );
    l.sections.forEach((s, i) => s.checkpoint.forEach((q, j) => addQ(stableId(`${slug}:s${i}:q${j}`), stableId(`${slug}:section:${i}`), q)));
    l.boss.forEach((q, j) => addQ(stableId(`${slug}:boss:${j}`), null, q));
    await tx.insert(questions).values(qRows);
    await tx.insert(questionOptions).values(oRows);
    await tx.insert(flashcards).values(
      l.flashcards.map((c, j) => ({ id: stableId(`${slug}:fc:${j}`), topicId, lessonId, front: c.front, back: c.back, status: "ai_draft" as const, generatedByModel: model })),
    );
    return { status: "created" as const, lessonId };
  });
}
