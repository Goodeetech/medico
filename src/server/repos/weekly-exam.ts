import "server-only";
import { and, desc, eq, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import {
  lessonSections,
  lessons,
  questionAttempts,
  questionOptions,
  questions,
  reviewItems,
  reviewStates,
  sectionProgress,
  topics,
  userProfiles,
  weeklyExamAnswers,
  weeklyExams,
  xpTransactions,
} from "@/server/db/schema";
import { retrievability, reviveCard } from "@/server/learning/fsrs";
import { EXAM_SIZE, GRACE_SECONDS, MIN_EXAM_SIZE, scoreExam, SECONDS_PER_QUESTION, seedFrom, selectExamQuestions, weekStartFor } from "@/server/learning/weekly-exam";
import { addDays } from "@/server/learning/motivation";
import { loadQuestions } from "./learning";

const examXp = (correct: number) => 20 + 5 * correct;

async function weekOf(userId: string, now = new Date()) {
  const [p] = await db.select({ tz: userProfiles.timezone }).from(userProfiles).where(eq(userProfiles.userId, userId));
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: p?.tz ?? "Africa/Lagos" }).format(now);
  const weekStart = weekStartFor(today);
  return { weekStart, nextWeek: addDays(weekStart, 7) };
}

/** Questions the student has studied: those in their reviews, plus case questions of lessons they finished. */
export async function examPool(userId: string, now: Date) {
  const enrolled = await db
    .select({ id: reviewItems.itemId, topicId: reviewItems.topicId, tier: reviewItems.tier, card: reviewStates.fsrsCard })
    .from(reviewItems)
    .innerJoin(reviewStates, eq(reviewStates.reviewItemId, reviewItems.id))
    .innerJoin(questions, eq(questions.id, reviewItems.itemId))
    .where(and(eq(reviewItems.userId, userId), eq(reviewItems.itemType, "question"), eq(reviewStates.isSuspended, false), or(isNull(questions.ownerId), eq(questions.ownerId, userId))));
  // Lessons with every section passed: their boss (case) questions join the pool.
  const finished = await db
    .select({ lessonId: lessons.id })
    .from(lessons)
    .innerJoin(lessonSections, eq(lessonSections.lessonId, lessons.id))
    .leftJoin(sectionProgress, and(eq(sectionProgress.lessonSectionId, lessonSections.id), eq(sectionProgress.userId, userId)))
    .where(or(isNull(lessons.ownerId), eq(lessons.ownerId, userId)))
    .groupBy(lessons.id)
    .having(sql`count(*) = count(*) filter (where ${sectionProgress.status} = 'passed')`);
  const bosses = finished.length
    ? await db
        .select({ id: questions.id, topicId: questions.topicId, tier: questions.tier })
        .from(questions)
        .where(and(inArray(questions.lessonId, finished.map((f) => f.lessonId)), isNull(questions.lessonSectionId)))
    : [];
  const seen = new Set(enrolled.map((e) => e.id));
  const withRecall = await Promise.all(
    enrolled.map(async (e) => ({ id: e.id, topicId: e.topicId, tier: e.tier as 1 | 2 | 3, recall: await retrievability(reviveCard(e.card), now) })),
  );
  return [...withRecall, ...bosses.filter((b) => !seen.has(b.id)).map((b) => ({ id: b.id, topicId: b.topicId, tier: b.tier as 1 | 2 | 3, recall: null }))];
}

export type WeeklyExamStatus =
  | { state: "locked"; studied: number; needed: number }
  | { state: "available"; size: number; minutes: number }
  | { state: "in_progress"; examId: string; secondsLeft: number }
  | { state: "done"; examId: string; score: number; correct: number; total: number; nextWeek: string };

/** Cheap status for Home, Review and the exam page (two or three small queries). */
export async function getWeeklyExamStatus(userId: string): Promise<WeeklyExamStatus> {
  const now = new Date();
  const { weekStart, nextWeek } = await weekOf(userId, now);
  const [exam] = await db.select().from(weeklyExams).where(and(eq(weeklyExams.userId, userId), eq(weeklyExams.weekStart, weekStart)));
  if (exam?.submittedAt) return { state: "done", examId: exam.id, score: exam.score ?? 0, correct: exam.correct ?? 0, total: exam.total ?? 0, nextWeek };
  if (exam) {
    const secondsLeft = Math.round((exam.expiresAt.getTime() - now.getTime()) / 1000);
    if (secondsLeft + GRACE_SECONDS > 0) return { state: "in_progress", examId: exam.id, secondsLeft: Math.max(0, secondsLeft) };
    const r = await submitWeeklyExam(userId, exam.id); // time ran out while away: mark what was answered
    return { state: "done", examId: exam.id, score: r.score, correct: r.correct, total: r.total, nextWeek };
  }
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)`.mapWith(Number) })
    .from(reviewItems)
    .where(and(eq(reviewItems.userId, userId), eq(reviewItems.itemType, "question")));
  if (n < MIN_EXAM_SIZE) return { state: "locked", studied: n, needed: MIN_EXAM_SIZE };
  // Same pool the paper is drawn from, so the card states the real number of questions.
  const size = Math.min(EXAM_SIZE, (await examPool(userId, now)).length);
  return { state: "available", size, minutes: Math.round((size * SECONDS_PER_QUESTION) / 60) };
}

/** Start this week's paper (or return the one already started). */
export async function startWeeklyExam(userId: string): Promise<string | { locked: true }> {
  const now = new Date();
  const { weekStart } = await weekOf(userId, now);
  const [existing] = await db.select({ id: weeklyExams.id }).from(weeklyExams).where(and(eq(weeklyExams.userId, userId), eq(weeklyExams.weekStart, weekStart)));
  if (existing) return existing.id;
  const pool = await examPool(userId, now);
  const ids = selectExamQuestions(pool, seedFrom(`${userId}:${weekStart}`));
  if (ids.length < MIN_EXAM_SIZE) return { locked: true };
  const expiresAt = new Date(now.getTime() + ids.length * SECONDS_PER_QUESTION * 1000);
  await db.insert(weeklyExams).values({ userId, weekStart, questionIds: ids, startedAt: now, expiresAt }).onConflictDoNothing();
  const [row] = await db.select({ id: weeklyExams.id }).from(weeklyExams).where(and(eq(weeklyExams.userId, userId), eq(weeklyExams.weekStart, weekStart)));
  return row.id;
}

async function ownedExam(userId: string, examId: string) {
  const [exam] = await db.select().from(weeklyExams).where(and(eq(weeklyExams.id, examId), eq(weeklyExams.userId, userId)));
  return exam ?? null;
}

/** Deterministic option order per exam and question, so a reload shows the same paper. */
function shuffleFor<T>(xs: T[], seed: number): T[] {
  const a = [...xs];
  let s = seed;
  for (let i = a.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export type ExamPaperQuestion = { id: string; tier: 1 | 2 | 3; stem: string; options: { id: string; text: string }[] };

/** The paper while it is being sat: no correct answers or explanations are sent to the browser. */
export async function getExamPaper(userId: string, examId: string) {
  const exam = await ownedExam(userId, examId);
  if (!exam) return null;
  const now = new Date();
  const secondsLeft = Math.round((exam.expiresAt.getTime() - now.getTime()) / 1000);
  if (exam.submittedAt || secondsLeft + GRACE_SECONDS <= 0) return { examId, finished: true as const };
  const [qMap, saved] = await Promise.all([
    loadQuestions(exam.questionIds),
    db.select({ questionId: weeklyExamAnswers.questionId, optionId: weeklyExamAnswers.optionId }).from(weeklyExamAnswers).where(eq(weeklyExamAnswers.examId, examId)),
  ]);
  const paper: ExamPaperQuestion[] = exam.questionIds.flatMap((id) => {
    const q = qMap.get(id);
    if (!q) return [];
    return [{ id, tier: q.tier, stem: q.stem, options: shuffleFor(q.options.map((o) => ({ id: o.id, text: o.text })), seedFrom(`${examId}:${id}`)) }];
  });
  return {
    examId,
    finished: false as const,
    secondsLeft: Math.max(0, secondsLeft),
    questions: paper,
    answers: Object.fromEntries(saved.map((a) => [a.questionId, a.optionId])) as Record<string, string>,
  };
}

/** Save (or change) one answer. Accepted until the clock runs out, plus a short grace period. */
export async function saveExamAnswer(userId: string, examId: string, questionId: string, optionId: string) {
  const exam = await ownedExam(userId, examId);
  if (!exam || exam.submittedAt) throw new Error("Exam not open");
  if (Date.now() > exam.expiresAt.getTime() + GRACE_SECONDS * 1000) throw new Error("Time is up");
  if (!exam.questionIds.includes(questionId)) throw new Error("Not on this paper");
  const [opt] = await db.select({ id: questionOptions.id }).from(questionOptions).where(and(eq(questionOptions.id, optionId), eq(questionOptions.questionId, questionId)));
  if (!opt) throw new Error("Option does not belong to question");
  await db
    .insert(weeklyExamAnswers)
    .values({ examId, userId, questionId, optionId })
    .onConflictDoUpdate({ target: [weeklyExamAnswers.examId, weeklyExamAnswers.questionId], set: { optionId, answeredAt: new Date() } });
}

/**
 * Save several answers at once (the whole sheet is sent with "Submit", so an answer whose own save
 * was still in flight is never lost). Invalid pairs are ignored; nothing is accepted after the grace period.
 */
export async function saveExamAnswers(userId: string, examId: string, answers: Record<string, string>) {
  const exam = await ownedExam(userId, examId);
  if (!exam || exam.submittedAt) return;
  if (Date.now() > exam.expiresAt.getTime() + GRACE_SECONDS * 1000) return;
  const pairs = Object.entries(answers).filter(([q]) => exam.questionIds.includes(q));
  if (pairs.length === 0) return;
  const valid = await db
    .select({ id: questionOptions.id, questionId: questionOptions.questionId })
    .from(questionOptions)
    .where(inArray(questionOptions.id, pairs.map(([, o]) => o)));
  const ok = pairs.filter(([q, o]) => valid.some((v) => v.id === o && v.questionId === q));
  if (ok.length === 0) return;
  await db
    .insert(weeklyExamAnswers)
    .values(ok.map(([questionId, optionId]) => ({ examId, userId, questionId, optionId })))
    .onConflictDoUpdate({ target: [weeklyExamAnswers.examId, weeklyExamAnswers.questionId], set: { optionId: sql`excluded.option_id`, answeredAt: new Date() } });
}

/** Mark the paper (idempotent). Unanswered questions count as wrong. */
export async function submitWeeklyExam(userId: string, examId: string) {
  const exam = await ownedExam(userId, examId);
  if (!exam) throw new Error("Unknown exam");
  if (exam.submittedAt) return { correct: exam.correct ?? 0, total: exam.total ?? 0, score: exam.score ?? 0, xp: 0 };

  const [saved, qRows] = await Promise.all([
    db
      .select({ questionId: weeklyExamAnswers.questionId, optionId: weeklyExamAnswers.optionId, isCorrect: questionOptions.isCorrect })
      .from(weeklyExamAnswers)
      .innerJoin(questionOptions, eq(questionOptions.id, weeklyExamAnswers.optionId))
      .where(eq(weeklyExamAnswers.examId, examId)),
    db.select({ id: questions.id, topic: topics.title }).from(questions).innerJoin(topics, eq(topics.id, questions.topicId)).where(inArray(questions.id, exam.questionIds)),
  ]);
  const answerBy = new Map(saved.map((s) => [s.questionId, s]));
  const topicBy = new Map(qRows.map((q) => [q.id, q.topic]));
  const result = scoreExam(exam.questionIds.map((id) => ({ topic: topicBy.get(id) ?? "Other", correct: answerBy.has(id) ? answerBy.get(id)!.isCorrect : null })));
  const xp = examXp(result.correct);
  const now = new Date();

  const marked = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(weeklyExams)
      .set({ submittedAt: now, correct: result.correct, total: result.total, score: result.score, breakdown: result.breakdown })
      .where(and(eq(weeklyExams.id, examId), eq(weeklyExams.userId, userId), isNull(weeklyExams.submittedAt)))
      .returning({ id: weeklyExams.id });
    if (!row) return false; // marked by a concurrent request
    if (saved.length) {
      await tx.insert(questionAttempts).values(saved.map((s) => ({ userId, questionId: s.questionId, context: "weekly_exam" as const, selectedOptionId: s.optionId, wasCorrect: s.isCorrect })));
    }
    await tx.insert(xpTransactions).values({ userId, amount: xp, reason: "weekly_exam", refType: "weekly_exam", refId: examId });
    return true;
  });
  return { ...result, xp: marked ? xp : 0 };
}

/** Marked paper with every question, the student's answer, the right answer and the explanation. */
export async function getExamResult(userId: string, examId: string) {
  const exam = await ownedExam(userId, examId);
  if (!exam?.submittedAt) return null;
  const [qMap, saved, topicRows] = await Promise.all([
    loadQuestions(exam.questionIds),
    db.select({ questionId: weeklyExamAnswers.questionId, optionId: weeklyExamAnswers.optionId }).from(weeklyExamAnswers).where(eq(weeklyExamAnswers.examId, examId)),
    db.select({ id: questions.id, topic: topics.title }).from(questions).innerJoin(topics, eq(topics.id, questions.topicId)).where(inArray(questions.id, exam.questionIds)),
  ]);
  const chosen = new Map(saved.map((s) => [s.questionId, s.optionId]));
  const topicBy = new Map(topicRows.map((t) => [t.id, t.topic]));
  return {
    examId,
    weekStart: exam.weekStart,
    correct: exam.correct ?? 0,
    total: exam.total ?? 0,
    score: exam.score ?? 0,
    minutesUsed: Math.max(1, Math.round((Math.min(exam.submittedAt.getTime(), exam.expiresAt.getTime()) - exam.startedAt.getTime()) / 60_000)),
    breakdown: exam.breakdown ?? [],
    questions: exam.questionIds.flatMap((id) => {
      const q = qMap.get(id);
      if (!q) return [];
      return [{ id, stem: q.stem, tier: q.tier, topic: topicBy.get(id) ?? "", explanation: q.explanation, chosen: chosen.get(id) ?? null, options: q.options.map((o) => ({ id: o.id, text: o.text, isCorrect: o.isCorrect })) }];
    }),
  };
}

/** Past weekly exams, newest first (for Progress). */
export async function listExamHistory(userId: string, limit = 8) {
  return db
    .select({ id: weeklyExams.id, weekStart: weeklyExams.weekStart, score: weeklyExams.score, correct: weeklyExams.correct, total: weeklyExams.total })
    .from(weeklyExams)
    .where(and(eq(weeklyExams.userId, userId), isNotNull(weeklyExams.submittedAt)))
    .orderBy(desc(weeklyExams.weekStart))
    .limit(limit);
}
