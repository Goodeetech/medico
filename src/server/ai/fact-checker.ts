import "server-only";
import { and, asc, eq, inArray, isNull, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/client";
import { flashcards, lessonSectionSources, lessonSections, lessons, questionOptions, questions, topics } from "@/server/db/schema";
import { generateStructuredWithSearch, TRUSTED_MEDICAL_DOMAINS } from "./client";
import { MODELS } from "./models";

/**
 * Fact-checks lesson content against trusted medical sources (web search restricted to
 * TRUSTED_MEDICAL_DOMAINS), corrects errors in place and records the sources used.
 * A lesson becomes `source_grounded` only when every section was verified or corrected.
 */

const INSTRUCTIONS = `You are a meticulous medical fact-checker for a final-year MBBS (Nigeria) learning app.
You receive one lesson section (text) and its multiple-choice checkpoint questions.

Do this:
1. Search the allowed trusted sources (guidelines, NCBI/StatPearls, WHO, NICE, MSD Manuals, CDC, NCDC, major journals) to verify EVERY factual claim in the text.
2. For EVERY question, verify that the option marked correct is truly correct, that every other option is truly wrong, and that the rationales and explanation are accurate.
3. Fix errors with the smallest change that makes the content correct. Keep the original style, tone, length and formatting (paragraphs, **bold**, "- " bullets, "1. " lists, "### " headings). Do not add tables or links.
4. If a claim cannot be confirmed in the trusted sources, replace it with a well-established statement you CAN confirm, or remove it. Never keep a guess.
5. Never add drug doses or numeric regimens. Do not add citations, page numbers or URLs into the text.
6. Keep every question with exactly 4 options and exactly ONE correct option, in the same order as given (you may rewrite their text).
7. "sources": list 1–5 pages you actually used from the search results (real URLs from the allowed domains), with their page titles.

"result": "verified" if nothing needed changing, "corrected" if you fixed anything, "unverifiable" only if the core of the section could not be checked at all.
"issues": short notes of what you changed and why (empty if verified).`;

const optionJson = {
  type: "object",
  additionalProperties: false,
  required: ["text", "correct", "rationale"],
  properties: { text: { type: "string" }, correct: { type: "boolean" }, rationale: { type: "string" } },
};
const questionJson = {
  type: "object",
  additionalProperties: false,
  required: ["stem", "explanation", "options"],
  properties: { stem: { type: "string" }, explanation: { type: "string" }, options: { type: "array", items: optionJson } },
};
const sourceJson = {
  type: "object",
  additionalProperties: false,
  required: ["title", "url"],
  properties: { title: { type: "string" }, url: { type: "string" } },
};
const SECTION_JSON = {
  type: "object",
  additionalProperties: false,
  required: ["result", "body", "issues", "questions", "sources"],
  properties: {
    result: { type: "string", enum: ["verified", "corrected", "unverifiable"] },
    body: { type: "string" },
    issues: { type: "array", items: { type: "string" } },
    questions: { type: "array", items: questionJson },
    sources: { type: "array", items: sourceJson },
  },
};

const option = z.object({ text: z.string().min(1), correct: z.boolean(), rationale: z.string() });
const question = z
  .object({ stem: z.string().min(5), explanation: z.string().min(5), options: z.array(option).length(4) })
  .refine((q) => q.options.filter((o) => o.correct).length === 1, "exactly one correct option");
const sectionResult = z.object({
  result: z.enum(["verified", "corrected", "unverifiable"]),
  body: z.string(),
  issues: z.array(z.string()),
  questions: z.array(question),
  sources: z.array(z.object({ title: z.string().min(1), url: z.string().url() })),
});

const trusted = (url: string) => {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return TRUSTED_MEDICAL_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`));
  } catch {
    return false;
  }
};

type LoadedQuestion = { id: string; stem: string; explanation: string; options: { id: string; text: string; isCorrect: boolean; rationale: string | null }[] };

async function loadQuestions(where: SQL): Promise<LoadedQuestion[]> {
  const qs = await db.select({ id: questions.id, stem: questions.stem, explanation: questions.explanation }).from(questions).where(where).orderBy(asc(questions.createdAt), asc(questions.id));
  if (qs.length === 0) return [];
  const opts = await db
    .select()
    .from(questionOptions)
    .where(inArray(questionOptions.questionId, qs.map((q) => q.id)))
    .orderBy(asc(questionOptions.sortOrder));
  return qs.map((q) => ({ ...q, options: opts.filter((o) => o.questionId === q.id).map((o) => ({ id: o.id, text: o.text, isCorrect: o.isCorrect, rationale: o.rationale })) }));
}

function describe(title: string, body: string, qs: LoadedQuestion[]): string {
  const parts = [`## Section: ${title}`, body, "", "## Checkpoint questions"];
  qs.forEach((q, i) => {
    parts.push(`Q${i + 1}. ${q.stem}`);
    q.options.forEach((o, k) => parts.push(`  ${String.fromCharCode(65 + k)}. ${o.text}${o.isCorrect ? "   [MARKED CORRECT]" : ""} | rationale: ${o.rationale ?? ""}`));
    parts.push(`  Explanation: ${q.explanation}`);
  });
  return parts.join("\n");
}

async function applyQuestionFixes(tx: Parameters<Parameters<typeof db.transaction>[0]>[0], loaded: LoadedQuestion[], fixed: z.infer<typeof question>[]) {
  for (let i = 0; i < loaded.length; i++) {
    const q = loaded[i];
    const f = fixed[i];
    if (!f || f.options.length !== q.options.length) continue;
    await tx.update(questions).set({ stem: f.stem, explanation: f.explanation, status: "source_grounded" }).where(eq(questions.id, q.id));
    for (let k = 0; k < q.options.length; k++) {
      await tx
        .update(questionOptions)
        .set({ text: f.options[k].text, isCorrect: f.options[k].correct, rationale: f.options[k].rationale })
        .where(eq(questionOptions.id, q.options[k].id));
    }
  }
}

export async function checkSection(userId: string, sectionId: string) {
  const [section] = await db.select().from(lessonSections).where(eq(lessonSections.id, sectionId));
  if (!section) throw new Error("Unknown section");
  const qs = await loadQuestions(eq(questions.lessonSectionId, sectionId));

  const out = await generateStructuredWithSearch({
    userId,
    feature: "fact_check",
    model: MODELS.reasoning,
    instructions: INSTRUCTIONS,
    input: describe(section.title, section.bodyMd, qs),
    name: "section_check",
    jsonSchema: SECTION_JSON,
    schema: sectionResult,
  });
  if (out.questions.length !== qs.length) throw new Error("Fact-check returned a different number of questions");
  // Strip labels the model may echo back from the input format ("## Section: …", "Q1. …").
  out.body = out.body.replace(/^\s*## Section:[^\n]*\n+/, "");
  for (const q of out.questions) q.stem = q.stem.replace(/^Q\d+\.\s+/, "");
  const sources = out.sources.filter((s) => trusted(s.url));
  const result = out.result !== "unverifiable" && sources.length === 0 ? "unverifiable" : out.result;

  await db.transaction(async (tx) => {
    await tx
      .update(lessonSections)
      .set({ bodyMd: result === "unverifiable" ? section.bodyMd : out.body, checkedAt: new Date(), checkResult: result })
      .where(eq(lessonSections.id, sectionId));
    if (result !== "unverifiable") await applyQuestionFixes(tx, qs, out.questions);
    await tx.delete(lessonSectionSources).where(eq(lessonSectionSources.lessonSectionId, sectionId));
    if (sources.length) await tx.insert(lessonSectionSources).values(sources.slice(0, 5).map((s) => ({ lessonSectionId: sectionId, title: s.title, url: s.url })));
  });
  return { result, issues: out.issues, sources: sources.length };
}

const EXTRAS_JSON = {
  type: "object",
  additionalProperties: false,
  required: ["questions", "flashcards", "issues"],
  properties: {
    questions: { type: "array", items: questionJson },
    flashcards: { type: "array", items: { type: "object", additionalProperties: false, required: ["front", "back"], properties: { front: { type: "string" }, back: { type: "string" } } } },
    issues: { type: "array", items: { type: "string" } },
  },
};

/** Boss-round cases and flashcards for the topic (no section text). */
async function checkExtras(userId: string, topicId: string, topicTitle: string) {
  const bossOnly = await loadQuestions(and(eq(questions.topicId, topicId), isNull(questions.lessonSectionId), isNull(questions.ownerId))!);
  const cards = await db.select().from(flashcards).where(and(eq(flashcards.topicId, topicId), isNull(flashcards.ownerId))).orderBy(asc(flashcards.id));

  const input = [
    `Topic: ${topicTitle}`,
    describe("Boss-round clinical cases", "(no section text; check the cases)", bossOnly),
    "## Flashcards",
    ...cards.map((c, i) => `F${i + 1}. FRONT: ${c.front} | BACK: ${c.back}`),
  ].join("\n");
  const out = await generateStructuredWithSearch({
    userId,
    feature: "fact_check",
    model: MODELS.reasoning,
    instructions: `${INSTRUCTIONS}\nHere you receive clinical-case questions and flashcards instead of a text section. Return "questions" (same count and order) and "flashcards" (same count and order, corrected if needed).`,
    input,
    name: "extras_check",
    jsonSchema: EXTRAS_JSON,
    schema: z.object({ questions: z.array(question), flashcards: z.array(z.object({ front: z.string().min(1), back: z.string().min(1) })), issues: z.array(z.string()) }),
  });
  await db.transaction(async (tx) => {
    if (out.questions.length === bossOnly.length) await applyQuestionFixes(tx, bossOnly, out.questions);
    if (out.flashcards.length === cards.length) {
      for (let i = 0; i < cards.length; i++) {
        await tx.update(flashcards).set({ front: out.flashcards[i].front, back: out.flashcards[i].back, status: "source_grounded" }).where(eq(flashcards.id, cards[i].id));
      }
    }
  });
  return { issues: out.issues };
}

/** Check a whole lesson: sections in parallel, then cases and flashcards. */
export async function checkLesson(userId: string, lessonId: string) {
  const [lesson] = await db.select({ id: lessons.id, topicId: lessons.topicId }).from(lessons).where(eq(lessons.id, lessonId));
  if (!lesson) throw new Error("Unknown lesson");
  const [topic] = await db.select({ title: topics.title }).from(topics).where(eq(topics.id, lesson.topicId));
  const sections = await db
    .select({ id: lessonSections.id, checkResult: lessonSections.checkResult })
    .from(lessonSections)
    .where(eq(lessonSections.lessonId, lessonId));

  // Parts already verified/corrected are not re-checked (saves time and money).
  const settled = await Promise.allSettled(
    sections.map((s) =>
      s.checkResult === "verified" || s.checkResult === "corrected"
        ? Promise.resolve({ result: s.checkResult, issues: [] as string[], sources: -1 })
        : checkSection(userId, s.id),
    ),
  );
  const extras = await checkExtras(userId, lesson.topicId, topic.title).catch((e: unknown) => ({ issues: [`extras failed: ${e instanceof Error ? e.message : e}`] }));

  const allChecked = settled.every((r) => r.status === "fulfilled" && r.value.result !== "unverifiable");
  if (allChecked) {
    await db.update(lessons).set({ status: "source_grounded" }).where(eq(lessons.id, lessonId));
    await db.update(topics).set({ isSample: false }).where(eq(topics.id, lesson.topicId));
  }
  return {
    allChecked,
    sections: settled.map((r) => (r.status === "fulfilled" ? r.value : { result: "error", issues: [String(r.reason)], sources: 0 })),
    extras,
  };
}

export async function listUncheckedLessonIds(): Promise<string[]> {
  const rows = await db.select({ id: lessons.id }).from(lessons).where(isNull(lessons.ownerId));
  return rows.map((r) => r.id);
}
