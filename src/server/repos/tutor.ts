import "server-only";
import { and, asc, desc, eq, gte, inArray, isNull, or, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import {
  deckParts,
  lessonSections,
  lessons,
  postings,
  questionAttempts,
  questions,
  reviewItems,
  reviewLogs,
  slidePages,
  subjects,
  topics,
  tutorMessages,
  tutorThreads,
  userPostings,
} from "@/server/db/schema";

/** Turns of history sent with each question (keeps the cost per turn flat however long a thread gets). */
export const HISTORY_MESSAGES = 12;

/**
 * The lesson section a question was asked from, with the slide text it teaches and the
 * checkpoint questions this student recently got wrong there. Null if the student can't see it.
 */
export async function sectionContext(userId: string, sectionId: string) {
  const [s] = await db
    .select({
      sectionTitle: lessonSections.title,
      body: lessonSections.bodyMd,
      slideFrom: lessonSections.slideFrom,
      slideTo: lessonSections.slideTo,
      lessonId: lessons.id,
      ownerId: lessons.ownerId,
      topicId: topics.id,
      topicTitle: topics.title,
    })
    .from(lessonSections)
    .innerJoin(lessons, eq(lessonSections.lessonId, lessons.id))
    .innerJoin(topics, eq(lessons.topicId, topics.id))
    .where(and(eq(lessonSections.id, sectionId), or(isNull(lessons.ownerId), eq(lessons.ownerId, userId))));
  if (!s) return null;

  const [slides, misses] = await Promise.all([
    s.ownerId && s.slideFrom !== null && s.slideTo !== null
      ? db
          .select({ n: slidePages.n, text: slidePages.text })
          .from(slidePages)
          .innerJoin(deckParts, and(eq(deckParts.deckId, slidePages.deckId), eq(deckParts.lessonId, s.lessonId)))
          .where(and(eq(slidePages.userId, userId), sql`${slidePages.n} between ${s.slideFrom} and ${s.slideTo}`))
          .orderBy(asc(slidePages.n))
      : Promise.resolve([]),
    db
      .selectDistinct({ stem: questions.stem })
      .from(questionAttempts)
      .innerJoin(questions, eq(questionAttempts.questionId, questions.id))
      .where(and(eq(questionAttempts.userId, userId), eq(questionAttempts.wasCorrect, false), eq(questions.lessonSectionId, sectionId)))
      .limit(4),
  ]);
  return { ...s, slides, missedQuestions: misses.map((m) => m.stem) };
}

/** Who the student is right now: current posting and topics they keep forgetting (last 30 days). */
export async function learnerCard(userId: string) {
  const since = new Date(Date.now() - 30 * 86_400_000);
  const [posting, weak] = await Promise.all([
    db
      .select({ name: subjects.name })
      .from(userPostings)
      .innerJoin(postings, eq(userPostings.postingId, postings.id))
      .innerJoin(subjects, eq(postings.subjectId, subjects.id))
      .where(and(eq(userPostings.userId, userId), eq(userPostings.status, "current")))
      .limit(1),
    db
      .select({ title: topics.title, misses: sql<number>`count(*)`.mapWith(Number) })
      .from(reviewLogs)
      .innerJoin(reviewItems, eq(reviewLogs.reviewItemId, reviewItems.id))
      .innerJoin(topics, eq(reviewItems.topicId, topics.id))
      .where(and(eq(reviewLogs.userId, userId), eq(reviewLogs.rating, 1), gte(reviewLogs.reviewedAt, since)))
      .groupBy(topics.title)
      .orderBy(desc(sql`count(*)`))
      .limit(5),
  ]);
  return { posting: posting[0]?.name ?? null, weakTopics: weak.map((w) => w.title) };
}

/** Returns the thread if this user owns it. */
export async function getThread(userId: string, threadId: string) {
  const [t] = await db.select().from(tutorThreads).where(and(eq(tutorThreads.id, threadId), eq(tutorThreads.userId, userId)));
  return t ?? null;
}

export async function createThread(userId: string, input: { title: string; lessonSectionId?: string | null; topicId?: string | null }) {
  const [t] = await db
    .insert(tutorThreads)
    .values({ userId, title: input.title.slice(0, 80), lessonSectionId: input.lessonSectionId ?? null, topicId: input.topicId ?? null })
    .returning();
  return t;
}

/** The last HISTORY_MESSAGES messages of a thread, oldest first. */
export async function recentMessages(userId: string, threadId: string, limit = HISTORY_MESSAGES) {
  const rows = await db
    .select({ role: tutorMessages.role, content: tutorMessages.content })
    .from(tutorMessages)
    .where(and(eq(tutorMessages.threadId, threadId), eq(tutorMessages.userId, userId)))
    .orderBy(desc(tutorMessages.createdAt))
    .limit(limit);
  return rows.reverse() as { role: "user" | "assistant"; content: string }[];
}

export async function addMessage(userId: string, threadId: string, role: "user" | "assistant", content: string) {
  await db.insert(tutorMessages).values({ threadId, userId, role, content });
  await db.update(tutorThreads).set({ updatedAt: new Date() }).where(and(eq(tutorThreads.id, threadId), eq(tutorThreads.userId, userId)));
}

/** The student's latest thread for a lesson section (so reopening the tutor continues it). */
export async function latestSectionThread(userId: string, sectionId: string) {
  const [t] = await db
    .select({ id: tutorThreads.id })
    .from(tutorThreads)
    .where(and(eq(tutorThreads.userId, userId), eq(tutorThreads.lessonSectionId, sectionId)))
    .orderBy(desc(tutorThreads.updatedAt))
    .limit(1);
  if (!t) return null;
  return { id: t.id, messages: await recentMessages(userId, t.id, 40) };
}

export async function listThreads(userId: string, limit = 20) {
  const rows = await db
    .select({ id: tutorThreads.id, title: tutorThreads.title, updatedAt: tutorThreads.updatedAt, topic: topics.title })
    .from(tutorThreads)
    .leftJoin(topics, eq(tutorThreads.topicId, topics.id))
    .where(eq(tutorThreads.userId, userId))
    .orderBy(desc(tutorThreads.updatedAt))
    .limit(limit);
  return rows;
}

/** Remove the given threads (only the user's own). */
export async function deleteThreads(userId: string, ids: string[]) {
  if (ids.length) await db.delete(tutorThreads).where(and(eq(tutorThreads.userId, userId), inArray(tutorThreads.id, ids)));
}
