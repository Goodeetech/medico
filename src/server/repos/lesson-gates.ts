import "server-only";
import { and, asc, eq, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { deckParts, lessonGates, lessonSections, lessons, questionAttempts, questions, sectionProgress, teachBacks, topicProgress, topics, xpTransactions } from "@/server/db/schema";
import { DELAYED_CHECK_HOURS, delayedCheckPassed, drawDelayedCheck } from "@/server/learning/gates";
import { grade, loadQuestions, type SubmittedAnswer } from "./learning";

const HOUR = 3_600_000;
const LEARNED_XP = 50;

export type GateState = { status: "none" | "pending" | "due" | "learned"; dueAt: Date | null };

/** The lesson must be catalogue content or the student's own. */
async function visibleLesson(userId: string, lessonId: string) {
  const [l] = await db
    .select({ id: lessons.id, ownerId: lessons.ownerId, topicId: lessons.topicId, topicTitle: topics.title, topicSlug: topics.slug, partTitle: deckParts.title, deckId: deckParts.deckId, partNo: deckParts.partNo })
    .from(lessons)
    .innerJoin(topics, eq(lessons.topicId, topics.id))
    .leftJoin(deckParts, eq(deckParts.lessonId, lessons.id))
    .where(and(eq(lessons.id, lessonId), or(isNull(lessons.ownerId), eq(lessons.ownerId, userId))));
  return l ?? null;
}

function stateOf(gate: { checkDueAt: Date; learnedAt: Date | null } | undefined, now = new Date()): GateState {
  if (!gate) return { status: "none", dueAt: null };
  if (gate.learnedAt) return { status: "learned", dueAt: null };
  return { status: gate.checkDueAt <= now ? "due" : "pending", dueAt: gate.checkDueAt };
}

export async function lessonGateState(userId: string, lessonId: string): Promise<GateState> {
  const [g] = await db.select().from(lessonGates).where(and(eq(lessonGates.userId, userId), eq(lessonGates.lessonId, lessonId)));
  return stateOf(g);
}

/**
 * Book the 24-hour check once every section is passed AND the explain-back is passed.
 * Idempotent: called after a final checkpoint and after a passed explain-back.
 */
export async function bookDelayedCheckIfReady(userId: string, lessonId: string): Promise<GateState> {
  const [[sections], [taught], [existing]] = await Promise.all([
    db
      .select({
        total: sql<number>`count(*)`.mapWith(Number),
        passed: sql<number>`count(*) filter (where ${sectionProgress.status} = 'passed')`.mapWith(Number),
      })
      .from(lessonSections)
      .leftJoin(sectionProgress, and(eq(sectionProgress.lessonSectionId, lessonSections.id), eq(sectionProgress.userId, userId)))
      .where(eq(lessonSections.lessonId, lessonId)),
    db.select({ id: teachBacks.id }).from(teachBacks).where(and(eq(teachBacks.userId, userId), eq(teachBacks.lessonId, lessonId), eq(teachBacks.passed, true))).limit(1),
    db.select().from(lessonGates).where(and(eq(lessonGates.userId, userId), eq(lessonGates.lessonId, lessonId))),
  ]);
  if (existing) return stateOf(existing);
  if (!sections || sections.total === 0 || sections.passed < sections.total || !taught) return { status: "none", dueAt: null };

  const lesson = await visibleLesson(userId, lessonId);
  if (!lesson) return { status: "none", dueAt: null };
  const now = new Date();
  const checkDueAt = new Date(now.getTime() + DELAYED_CHECK_HOURS * HOUR);
  await db.transaction(async (tx) => {
    await tx.insert(lessonGates).values({ userId, lessonId, pendingSince: now, checkDueAt }).onConflictDoNothing();
    // Only catalogue lessons feed the curriculum topic's exit status (a slide deck may cover only part of a topic).
    if (lesson.ownerId === null) {
      await tx
        .insert(topicProgress)
        .values({ userId, topicId: lesson.topicId, status: "learned_pending", delayedCheckDueAt: checkDueAt })
        .onConflictDoUpdate({ target: [topicProgress.userId, topicProgress.topicId], set: { status: "learned_pending", delayedCheckDueAt: checkDueAt } });
    }
  });
  return { status: "pending", dueAt: checkDueAt };
}

const titleOf = (l: { ownerId: string | null; topicTitle: string; partTitle: string | null }) => (l.ownerId ? (l.partTitle ?? l.topicTitle) : l.topicTitle);
const backHref = (l: { ownerId: string | null; topicSlug: string; deckId: string | null; partNo: number | null }) =>
  l.ownerId && l.deckId ? `/deck/${l.deckId}/${l.partNo}` : `/study/${l.topicSlug}`;

/** The delayed check for a lesson: its questions when due, or when it opens. */
export async function getDelayedCheck(userId: string, lessonId: string) {
  const lesson = await visibleLesson(userId, lessonId);
  if (!lesson) return null;
  const [gate] = await db.select().from(lessonGates).where(and(eq(lessonGates.userId, userId), eq(lessonGates.lessonId, lessonId)));
  const state = stateOf(gate);
  const base = { lessonId, title: titleOf(lesson), backHref: backHref(lesson), state };
  if (state.status !== "due" || !gate) return { ...base, questions: [] };

  const pool = await db.select({ id: questions.id, tier: questions.tier }).from(questions).where(eq(questions.lessonId, lessonId));
  const missed = pool.length
    ? await db
        .selectDistinct({ id: questionAttempts.questionId })
        .from(questionAttempts)
        .where(and(eq(questionAttempts.userId, userId), eq(questionAttempts.wasCorrect, false), inArray(questionAttempts.questionId, pool.map((p) => p.id))))
    : [];
  const missedSet = new Set(missed.map((m) => m.id));
  // Seeded by the attempt number, so a refresh shows the same questions and a retry shows a new mix.
  const ids = drawDelayedCheck(
    pool.map((p) => ({ id: p.id, tier: p.tier as 1 | 2 | 3, missedBefore: missedSet.has(p.id) })),
    gate.checkAttempts * 7919 + gate.pendingSince.getTime() % 100_000,
  );
  const qMap = await loadQuestions(ids);
  return { ...base, questions: ids.map((id) => qMap.get(id)!).filter(Boolean) };
}

export type DelayedCheckResult = {
  passed: boolean;
  correct: number;
  total: number;
  xp: number;
  nextDueAt: Date | null;
  results: { questionId: string; correct: boolean }[];
  /** Sections to re-read, from the questions missed. */
  reread: string[];
};

export async function submitDelayedCheck(userId: string, lessonId: string, answers: SubmittedAnswer[]): Promise<DelayedCheckResult> {
  const now = new Date();
  const lesson = await visibleLesson(userId, lessonId);
  if (!lesson) throw new Error("Unknown lesson");
  const [gate] = await db.select().from(lessonGates).where(and(eq(lessonGates.userId, userId), eq(lessonGates.lessonId, lessonId), isNull(lessonGates.learnedAt), lte(lessonGates.checkDueAt, now)));
  if (!gate) throw new Error("No check due");

  const ids = answers.map((a) => a.questionId);
  const [owned, graded] = await Promise.all([
    db.select({ id: questions.id, sectionId: questions.lessonSectionId }).from(questions).where(and(eq(questions.lessonId, lessonId), inArray(questions.id, ids))),
    grade(answers),
  ]);
  if (owned.length !== new Set(ids).size) throw new Error("Question does not belong to this lesson");

  const passed = delayedCheckPassed(graded.map((g) => ({ correct: g.topicCorrect, tier: g.tier })));
  const nextDueAt = passed ? null : new Date(now.getTime() + DELAYED_CHECK_HOURS * HOUR);

  await db.transaction(async (tx) => {
    await tx.insert(questionAttempts).values(
      graded.map((g) => ({ userId, questionId: g.questionId, context: "delayed_check" as const, selectedOptionId: g.optionId, wasCorrect: g.topicCorrect, responseMs: g.responseMs ?? null })),
    );
    await tx
      .update(lessonGates)
      .set(passed ? { learnedAt: now, checkAttempts: gate.checkAttempts + 1 } : { checkDueAt: nextDueAt!, checkAttempts: gate.checkAttempts + 1 })
      .where(and(eq(lessonGates.userId, userId), eq(lessonGates.lessonId, lessonId)));
    if (lesson.ownerId === null) {
      await tx
        .update(topicProgress)
        .set(passed ? { status: "learned", delayedCheckPassedAt: now, learnedAt: now, vignettePassedAt: now } : { delayedCheckDueAt: nextDueAt })
        .where(and(eq(topicProgress.userId, userId), eq(topicProgress.topicId, lesson.topicId)));
    }
    if (passed) await tx.insert(xpTransactions).values({ userId, amount: LEARNED_XP, reason: "lesson_learned", refType: "lesson", refId: lessonId });
  });

  const missedSections = new Set(owned.filter((o) => graded.some((g) => g.questionId === o.id && !g.topicCorrect)).flatMap((o) => (o.sectionId ? [o.sectionId] : [])));
  const reread = missedSections.size
    ? (await db.select({ title: lessonSections.title }).from(lessonSections).where(inArray(lessonSections.id, [...missedSections])).orderBy(asc(lessonSections.seq))).map((r) => r.title)
    : [];

  return {
    passed,
    correct: graded.filter((g) => g.topicCorrect).length,
    total: graded.length,
    xp: passed ? LEARNED_XP : 0,
    nextDueAt,
    results: graded.map((g) => ({ questionId: g.questionId, correct: g.topicCorrect })),
    reread,
  };
}

/** Checks that are due now (for Home and Progress), oldest first. */
export async function listDueChecks(userId: string, now = new Date()) {
  const rows = await db
    .select({ lessonId: lessonGates.lessonId, dueAt: lessonGates.checkDueAt, ownerId: lessons.ownerId, topicTitle: topics.title, partTitle: deckParts.title })
    .from(lessonGates)
    .innerJoin(lessons, eq(lessonGates.lessonId, lessons.id))
    .innerJoin(topics, eq(lessons.topicId, topics.id))
    .leftJoin(deckParts, eq(deckParts.lessonId, lessons.id))
    .where(and(eq(lessonGates.userId, userId), isNull(lessonGates.learnedAt), lte(lessonGates.checkDueAt, now)))
    .orderBy(asc(lessonGates.checkDueAt));
  return rows.map((r) => ({ lessonId: r.lessonId, title: titleOf({ ownerId: r.ownerId, topicTitle: r.topicTitle, partTitle: r.partTitle }), href: `/check/${r.lessonId}` }));
}

/** Lessons learned (passed the delayed check), by lesson id. */
export async function learnedLessonIds(userId: string): Promise<Set<string>> {
  const rows = await db.select({ id: lessonGates.lessonId }).from(lessonGates).where(and(eq(lessonGates.userId, userId), sql`${lessonGates.learnedAt} is not null`));
  return new Set(rows.map((r) => r.id));
}
