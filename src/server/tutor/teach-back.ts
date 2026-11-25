import "server-only";
import { and, asc, desc, eq, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";
import { generateStructured } from "@/server/ai/client";
import { MODELS } from "@/server/ai/models";
import { db } from "@/server/db/client";
import { lessonSections, lessons, teachBacks, topicProgress, topics, xpTransactions } from "@/server/db/schema";
import { TEACH_BACK_PASS } from "@/server/learning/gates";
import { bookDelayedCheckIfReady } from "@/server/repos/lesson-gates";

/** Below this the explanation can't show understanding, so it isn't sent to the model (costs nothing). */
export const TEACH_BACK_MIN_WORDS = 30;
const TEACH_BACK_XP = 60;

const JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["score", "covered", "missed", "misconceptions", "critical_misconception", "fix"],
  properties: {
    score: { type: "number" },
    covered: { type: "array", items: { type: "string" } },
    missed: { type: "array", items: { type: "string" } },
    misconceptions: { type: "array", items: { type: "string" } },
    critical_misconception: { type: "boolean" },
    fix: { type: "string" },
  },
};
const output = z.object({
  score: z.number().min(0).max(1),
  covered: z.array(z.string()).max(8),
  missed: z.array(z.string()).max(8),
  misconceptions: z.array(z.string()).max(5),
  critical_misconception: z.boolean(),
  fix: z.string().min(1),
});

const SYSTEM = `You mark a final-year MBBS student's "explain it back" (Feynman) answer: they explain a lesson's main idea in their own words.

Mark understanding, not wording, spelling or style. Judge only against the lesson content provided.
1. List the lesson's key ideas (4–7) silently. covered = ideas they explained correctly (short phrases). missed = important ideas absent or too vague to show understanding.
2. misconceptions = statements that are WRONG (quote or paraphrase them briefly and say what is right). critical_misconception = true only if an error would be dangerous in practice or reverses a core concept.
3. score 0–1: the share of key ideas explained correctly with their WHY, minus a penalty for each misconception. Reciting terms without the mechanism earns little. A clear, correct, mechanism-level explanation of the core ideas scores ≥ 0.7 even if some detail is missing.
4. fix: 60–140 words of targeted teaching that closes the biggest gap or corrects the misconception, in plain English then the proper term. Address the student as "you". Formatting: paragraphs, **bold**, "- " bullets only.`;

/** What the student is asked to explain, built from the lesson itself (no model call). */
export function teachBackPrompt(title: string, sectionTitles: string[]) {
  const list = sectionTitles.slice(0, 5).join("; ");
  return `Explain "${title}" in your own words, as if teaching a junior student. Cover the main ideas (${list}) and, for each, WHY it is so.`;
}

/** The lesson must be catalogue content or the student's own. */
async function visibleLesson(userId: string, lessonId: string) {
  const [l] = await db
    .select({ id: lessons.id, ownerId: lessons.ownerId, topicId: lessons.topicId, topicTitle: topics.title })
    .from(lessons)
    .innerJoin(topics, eq(lessons.topicId, topics.id))
    .where(and(eq(lessons.id, lessonId), or(isNull(lessons.ownerId), eq(lessons.ownerId, userId))));
  return l ?? null;
}

export async function latestTeachBack(userId: string, lessonId: string) {
  const [last] = await db
    .select({ score: teachBacks.score, passed: teachBacks.passed })
    .from(teachBacks)
    .where(and(eq(teachBacks.userId, userId), eq(teachBacks.lessonId, lessonId)))
    .orderBy(desc(teachBacks.passed), desc(teachBacks.createdAt))
    .limit(1);
  return last ?? null;
}

export type TeachBackResult = { passed: boolean; score: number; covered: string[]; missed: string[]; misconceptions: string[]; fix: string; xp: number; checkDueAt: Date | null };

export async function submitTeachBack(userId: string, lessonId: string, title: string, answer: string): Promise<TeachBackResult | { tooShort: true }> {
  if (answer.trim().split(/\s+/).length < TEACH_BACK_MIN_WORDS) return { tooShort: true };
  const lesson = await visibleLesson(userId, lessonId);
  if (!lesson) throw new Error("Unknown lesson");
  const sections = await db
    .select({ title: lessonSections.title, body: lessonSections.bodyMd })
    .from(lessonSections)
    .where(eq(lessonSections.lessonId, lessonId))
    .orderBy(asc(lessonSections.seq));

  const out = await generateStructured({
    userId,
    feature: "teach_back",
    model: MODELS.reasoning,
    reasoningEffort: "medium",
    name: "teach_back",
    jsonSchema: JSON_SCHEMA,
    schema: output,
    messages: [
      { role: "system", content: SYSTEM },
      {
        role: "user",
        content: [
          `Lesson: ${title} (topic: ${lesson.topicTitle})`,
          `What the student was asked: ${teachBackPrompt(title, sections.map((s) => s.title))}`,
          `Lesson content:\n\n${sections.map((s) => `### ${s.title}\n${s.body}`).join("\n\n")}`,
          `Student's explanation:\n"""${answer.trim().slice(0, 4000)}"""`,
        ].join("\n\n"),
      },
    ],
  });

  const passed = out.score >= TEACH_BACK_PASS && !out.critical_misconception;
  const before = await latestTeachBack(userId, lessonId);
  const xp = passed && !before?.passed ? TEACH_BACK_XP : 0;
  const feedback = { covered: out.covered, missed: out.missed, misconceptions: out.misconceptions, fix: out.fix };

  await db.transaction(async (tx) => {
    const [row] = await tx.insert(teachBacks).values({ userId, lessonId, answer: answer.trim(), score: out.score, passed, feedback }).returning({ id: teachBacks.id });
    // Rule: only catalogue lessons feed the topic's exit evidence. A lesson from the student's own
    // slides covers whatever the lecturer chose, not necessarily the whole curriculum topic.
    if (lesson.ownerId === null) {
      await tx
        .insert(topicProgress)
        .values({ userId, topicId: lesson.topicId, status: "in_progress", teachBackScore: out.score })
        .onConflictDoUpdate({
          target: [topicProgress.userId, topicProgress.topicId],
          set: { teachBackScore: sql`greatest(coalesce(${topicProgress.teachBackScore}, 0), ${out.score})` },
        });
    }
    if (xp) await tx.insert(xpTransactions).values({ userId, amount: xp, reason: "teach_back_passed", refType: "teach_back", refId: row.id });
  });

  const gate = passed ? await bookDelayedCheckIfReady(userId, lessonId) : null;
  return { passed, score: out.score, ...feedback, xp, checkDueAt: gate?.dueAt ?? null };
}
