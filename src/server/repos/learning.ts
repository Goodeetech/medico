import "server-only";
import { and, asc, count, eq, inArray, isNull, lte, sql, sum } from "drizzle-orm";
import { db } from "@/server/db/client";
import {
  flashcards,
  lessonSectionSources,
  lessonSections,
  lessons,
  questionAttempts,
  questionOptions,
  questions,
  reviewItems,
  reviewLogs,
  reviewStates,
  sectionProgress,
  specialties,
  streakDays,
  subjects,
  topicProgress,
  topics,
  userProfiles,
  xpTransactions,
} from "@/server/db/schema";
import { cardColumns, newCard, reviewCard, reviveCard, type Grade } from "@/server/learning/fsrs";
import { checkpointPassed, sectionAfterCheckpoint, sectionStatuses, type SectionStatus } from "@/server/learning/gates";
import { computeStreak, levelFor, QUALIFYING_ROUNDS, xpFor } from "@/server/learning/motivation";
import { gradeForAnswer, type Confidence } from "@/server/learning/rating";

/** All functions take `userId` explicitly — there are no unscoped queries on user data (§1.4). */

export type PlayerOption = { id: string; label: string; text: string; isCorrect: boolean; rationale: string | null };
export type PlayerQuestion = { id: string; tier: 1 | 2 | 3; stem: string; explanation: string; options: PlayerOption[] };

export async function loadQuestions(ids: string[]): Promise<Map<string, PlayerQuestion>> {
  if (ids.length === 0) return new Map();
  const [qs, opts] = await Promise.all([
    db.select({ id: questions.id, tier: questions.tier, stem: questions.stem, explanation: questions.explanation }).from(questions).where(inArray(questions.id, ids)),
    db
      .select({
        id: questionOptions.id,
        questionId: questionOptions.questionId,
        label: questionOptions.label,
        text: questionOptions.text,
        isCorrect: questionOptions.isCorrect,
        rationale: questionOptions.rationale,
      })
      .from(questionOptions)
      .where(inArray(questionOptions.questionId, ids))
      .orderBy(asc(questionOptions.sortOrder)),
  ]);
  const map = new Map<string, PlayerQuestion>(qs.map((q) => [q.id, { ...q, tier: q.tier as 1 | 2 | 3, options: [] }]));
  for (const o of opts) map.get(o.questionId)?.options.push({ id: o.id, label: o.label, text: o.text, isCorrect: o.isCorrect, rationale: o.rationale });
  return map;
}

// ───────────────────────────── Lesson player ─────────────────────────────

export async function getLessonPlayer(userId: string, topicSlug: string) {
  const [topic] = await db
    .select({ id: topics.id, slug: topics.slug, title: topics.title, isSample: topics.isSample, subjectName: subjects.name, subjectSlug: subjects.slug })
    .from(topics)
    .innerJoin(specialties, eq(topics.specialtyId, specialties.id))
    .innerJoin(subjects, eq(specialties.subjectId, subjects.id))
    .where(and(eq(topics.slug, topicSlug), isNull(topics.ownerId)));
  if (!topic) return null;

  const [lesson] = await db
    .select({ id: lessons.id, intro: lessons.intro, status: lessons.status })
    .from(lessons)
    .where(and(eq(lessons.topicId, topic.id), isNull(lessons.ownerId)))
    .orderBy(sql`${lessons.version} desc`)
    .limit(1);
  if (!lesson) return { topic, lesson: null, sections: [], boss: [] as PlayerQuestion[] };
  return { topic, lesson, ...(await loadLessonBody(userId, lesson.id)) };
}

/** Sections (with progress, sources and checkpoint pools) and boss questions of one lesson. */
export async function loadLessonBody(userId: string, lessonId: string) {
  const sectionRows = await db
    .select({
      id: lessonSections.id,
      seq: lessonSections.seq,
      kind: lessonSections.kind,
      title: lessonSections.title,
      bodyMd: lessonSections.bodyMd,
      checkResult: lessonSections.checkResult,
      slideFrom: lessonSections.slideFrom,
      slideTo: lessonSections.slideTo,
    })
    .from(lessonSections)
    .where(eq(lessonSections.lessonId, lessonId))
    .orderBy(asc(lessonSections.seq));
  const sectionIds = sectionRows.map((s) => s.id);

  // Sources each section was fact-checked against (shown as "Checked against").
  const sourceRows = sectionIds.length
    ? await db.select({ sectionId: lessonSectionSources.lessonSectionId, title: lessonSectionSources.title, url: lessonSectionSources.url }).from(lessonSectionSources).where(inArray(lessonSectionSources.lessonSectionId, sectionIds))
    : [];

  const [progress, pool, bossRows] = await Promise.all([
    sectionIds.length
      ? db.select().from(sectionProgress).where(and(eq(sectionProgress.userId, userId), inArray(sectionProgress.lessonSectionId, sectionIds)))
      : Promise.resolve([]),
    sectionIds.length
      ? db.select({ id: questions.id, sectionId: questions.lessonSectionId }).from(questions).where(inArray(questions.lessonSectionId, sectionIds))
      : Promise.resolve([]),
    db
      .select({ id: questions.id })
      .from(questions)
      .where(and(eq(questions.lessonId, lessonId), isNull(questions.lessonSectionId), eq(questions.tier, 3))),
  ]);
  const qMap = await loadQuestions([...pool.map((p) => p.id), ...bossRows.map((b) => b.id)]);
  const progressBy = new Map(progress.map((p) => [p.lessonSectionId, p]));
  const statuses = sectionStatuses(
    sectionRows.map((s) => progressBy.get(s.id)?.status === "passed"),
    sectionRows.map((s) => progressBy.get(s.id)?.status === "stuck"),
  );

  return {
    sections: sectionRows.map((s, i) => ({
      ...s,
      sources: sourceRows.filter((r) => r.sectionId === s.id).map((r) => ({ title: r.title, url: r.url })),
      status: statuses[i] as SectionStatus,
      attempts: progressBy.get(s.id)?.attempts ?? 0,
      checkpoint: pool.filter((p) => p.sectionId === s.id).map((p) => qMap.get(p.id)!).filter(Boolean),
    })),
    boss: bossRows.map((b) => qMap.get(b.id)!).filter(Boolean),
  };
}

/** Which topics have playable lessons (used by the path, the topic page and the prerequisite lock). */
export async function listPlayableTopicIds(): Promise<Set<string>> {
  const rows = await db.selectDistinct({ topicId: lessons.topicId }).from(lessons).where(isNull(lessons.ownerId));
  return new Set(rows.map((r) => r.topicId));
}

// ───────────────────────────── Answering ─────────────────────────────

export type SubmittedAnswer = { questionId: string; optionId: string; responseMs?: number; confidence?: Confidence };

/** Re-grade on the server (never trust the client's verdict) and return correctness per answer. */
export async function grade(answers: SubmittedAnswer[]) {
  const ids = answers.map((a) => a.questionId);
  const qMap = await loadQuestions(ids);
  return answers.map((a) => {
    const q = qMap.get(a.questionId);
    if (!q) throw new Error("Unknown question");
    const opt = q.options.find((o) => o.id === a.optionId);
    if (!opt) throw new Error("Option does not belong to question");
    return { ...a, tier: q.tier, topicCorrect: opt.isCorrect };
  });
}

/** Local calendar day for the user (streaks follow the user's clock, not UTC). */
async function localDay(userId: string, at: Date): Promise<string> {
  const [p] = await db.select({ tz: userProfiles.timezone }).from(userProfiles).where(eq(userProfiles.userId, userId));
  return new Intl.DateTimeFormat("en-CA", { timeZone: p?.tz ?? "Africa/Lagos" }).format(at);
}

async function recordRound(userId: string, at: Date, items: number) {
  const day = await localDay(userId, at);
  await db
    .insert(streakDays)
    .values({ userId, day, roundsCompleted: 1, itemsAnswered: items, qualified: QUALIFYING_ROUNDS <= 1 })
    .onConflictDoUpdate({
      target: [streakDays.userId, streakDays.day],
      set: {
        roundsCompleted: sql`${streakDays.roundsCompleted} + 1`,
        itemsAnswered: sql`${streakDays.itemsAnswered} + ${items}`,
        qualified: sql`${streakDays.roundsCompleted} + 1 >= ${QUALIFYING_ROUNDS}`,
      },
    });
}

type EnrolItem = {
  type: "question" | "flashcard";
  id: string;
  topicId: string;
  tier: number;
  grade: Grade;
  meta: { responseMs?: number; confidence?: number; correct?: boolean };
};

/**
 * Create FSRS cards for items on first contact and apply their first rating, in one batch
 * (one lookup + one transaction of three multi-row inserts, however many items).
 * Items that already have a card are skipped; their reviews go through answerReview.
 */
async function enrolMany(userId: string, items: EnrolItem[], at: Date) {
  if (items.length === 0) return;
  const existing = await db
    .select({ type: reviewItems.itemType, id: reviewItems.itemId })
    .from(reviewItems)
    .where(and(eq(reviewItems.userId, userId), inArray(reviewItems.itemId, items.map((i) => i.id))));
  const have = new Set(existing.map((e) => `${e.type}:${e.id}`));
  const seen = new Set<string>();
  const fresh = items.filter((i) => {
    const k = `${i.type}:${i.id}`;
    if (have.has(k) || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  if (fresh.length === 0) return;

  const cards = await Promise.all(
    fresh.map(async (i) => {
      const before = await newCard(at);
      const { card, revlog } = await reviewCard(before, i.grade, at);
      return { item: i, before, card, revlog };
    }),
  );
  await db.transaction(async (tx) => {
    const inserted = await tx
      .insert(reviewItems)
      .values(fresh.map((i) => ({ userId, itemType: i.type, itemId: i.id, topicId: i.topicId, tier: i.tier })))
      .onConflictDoNothing()
      .returning({ id: reviewItems.id, type: reviewItems.itemType, itemId: reviewItems.itemId });
    if (inserted.length === 0) return;
    const byKey = new Map(cards.map((c) => [`${c.item.type}:${c.item.id}`, c]));
    const rows = inserted.map((r) => ({ ri: r, c: byKey.get(`${r.type}:${r.itemId}`)! }));
    await tx.insert(reviewStates).values(rows.map(({ ri, c }) => ({ reviewItemId: ri.id, userId, ...cardColumns(c.card), firstLearnedAt: at, fsrsCard: c.card })));
    await tx.insert(reviewLogs).values(
      rows.map(({ ri, c }) => ({
        reviewItemId: ri.id,
        userId,
        reviewedAt: at,
        rating: c.item.grade,
        stateBefore: c.before.state,
        dueBefore: c.before.dueAt,
        stabilityBefore: c.before.stability,
        difficultyBefore: c.before.difficulty,
        scheduledDays: (c.card.scheduledDays as number | undefined) ?? null,
        responseMs: c.item.meta.responseMs ?? null,
        confidence: c.item.meta.confidence ?? null,
        wasCorrect: c.item.meta.correct ?? null,
        fsrsRevlog: c.revlog,
      })),
    );
  });
}

export async function submitCheckpoint(userId: string, topicId: string, sectionId: string, answers: SubmittedAnswer[]) {
  const now = new Date();
  // The section must belong to a lesson this user can see (catalogue or their own) on this topic,
  // and every answered question must belong to that section. Lookups run in parallel.
  const ids = answers.map((a) => a.questionId);
  const [[owner], inSection, graded, [prev]] = await Promise.all([
    db
      .select({ lessonId: lessons.id, ownerId: lessons.ownerId, topicId: lessons.topicId })
      .from(lessonSections)
      .innerJoin(lessons, eq(lessonSections.lessonId, lessons.id))
      .where(eq(lessonSections.id, sectionId)),
    db.select({ id: questions.id }).from(questions).where(and(eq(questions.lessonSectionId, sectionId), inArray(questions.id, ids))),
    grade(answers),
    db.select().from(sectionProgress).where(and(eq(sectionProgress.userId, userId), eq(sectionProgress.lessonSectionId, sectionId))),
  ]);
  if (!owner || owner.topicId !== topicId || (owner.ownerId !== null && owner.ownerId !== userId)) throw new Error("Unknown section");
  if (inSection.length !== new Set(ids).size) throw new Error("Question does not belong to this section");
  const passed = checkpointPassed(graded.map((g) => ({ correct: g.topicCorrect, tier: g.tier })));

  const next = prev?.status === "passed" ? { status: "passed" as const, attempts: prev.attempts } : sectionAfterCheckpoint(prev?.attempts ?? 0, passed);

  let combo = 0;
  let xp = 0;
  for (const g of graded) {
    combo = g.topicCorrect ? combo + 1 : 0;
    xp += xpFor({ kind: "answer", correct: g.topicCorrect, tier: g.tier, intervalDays: 0, combo });
  }
  if (next.status === "passed" && prev?.status !== "passed") xp += xpFor({ kind: "section_passed" });

  await db.transaction(async (tx) => {
    await tx.insert(questionAttempts).values(
      graded.map((g) => ({
        userId,
        questionId: g.questionId,
        context: "checkpoint" as const,
        selectedOptionId: g.optionId,
        wasCorrect: g.topicCorrect,
        responseMs: g.responseMs ?? null,
      })),
    );
    await tx
      .insert(sectionProgress)
      .values({ userId, lessonSectionId: sectionId, status: next.status, attempts: next.attempts, passedAt: next.status === "passed" ? now : null })
      .onConflictDoUpdate({
        target: [sectionProgress.userId, sectionProgress.lessonSectionId],
        set: { status: next.status, attempts: next.attempts, passedAt: next.status === "passed" ? sql`coalesce(${sectionProgress.passedAt}, now())` : null },
      });
    await tx.insert(topicProgress).values({ userId, topicId, status: "in_progress" }).onConflictDoNothing();
    if (xp > 0) await tx.insert(xpTransactions).values({ userId, amount: xp, reason: passed ? "checkpoint_passed" : "checkpoint_answers", refType: "lesson_section", refId: sectionId });
  });

  // Every answered checkpoint question joins spaced repetition (a miss is simply rated Again);
  // passing a section also schedules this lesson's flashcards. One batch for all of them.
  const newlyPassed = next.status === "passed" && prev?.status !== "passed";
  const [cards] = await Promise.all([
    newlyPassed ? db.select({ id: flashcards.id }).from(flashcards).where(eq(flashcards.lessonId, owner.lessonId)) : Promise.resolve([]),
    recordRound(userId, now, graded.length),
  ]);
  await enrolMany(
    userId,
    [
      ...graded.map((g) => ({ type: "question" as const, id: g.questionId, topicId, tier: g.tier, grade: (g.topicCorrect ? 3 : 1) as Grade, meta: { responseMs: g.responseMs, correct: g.topicCorrect } })),
      ...cards.map((c) => ({ type: "flashcard" as const, id: c.id, topicId, tier: 1, grade: 3 as Grade, meta: {} })),
    ],
    now,
  );

  return { lessonId: owner.lessonId, passed, status: next.status, attempts: next.attempts, xp, results: graded.map((g) => ({ questionId: g.questionId, correct: g.topicCorrect })) };
}

// ───────────────────────────── Review queue ─────────────────────────────

export type DueItem =
  | { reviewItemId: string; kind: "question"; topicTitle: string; question: PlayerQuestion; lastReview: Date | null }
  | { reviewItemId: string; kind: "flashcard"; topicTitle: string; front: string; back: string; lastReview: Date | null };

export async function countDue(userId: string, at = new Date()): Promise<number> {
  const [r] = await db
    .select({ n: count() })
    .from(reviewStates)
    .where(and(eq(reviewStates.userId, userId), eq(reviewStates.isSuspended, false), lte(reviewStates.due, at)));
  return r?.n ?? 0;
}

/** Due items, most overdue first (uses the (user_id, due) partial index). */
export async function getDueItems(userId: string, limit: number, at = new Date()): Promise<DueItem[]> {
  const rows = await db
    .select({
      reviewItemId: reviewItems.id,
      itemType: reviewItems.itemType,
      itemId: reviewItems.itemId,
      topicTitle: topics.title,
      lastReview: reviewStates.lastReview,
    })
    .from(reviewStates)
    .innerJoin(reviewItems, eq(reviewStates.reviewItemId, reviewItems.id))
    .innerJoin(topics, eq(reviewItems.topicId, topics.id))
    .where(and(eq(reviewStates.userId, userId), eq(reviewStates.isSuspended, false), lte(reviewStates.due, at)))
    .orderBy(asc(reviewStates.due))
    .limit(limit);

  const qIds = rows.filter((r) => r.itemType === "question").map((r) => r.itemId);
  const fIds = rows.filter((r) => r.itemType === "flashcard").map((r) => r.itemId);
  const [qMap, cards] = await Promise.all([
    loadQuestions(qIds),
    fIds.length ? db.select().from(flashcards).where(inArray(flashcards.id, fIds)) : Promise.resolve([]),
  ]);
  const cardMap = new Map(cards.map((c) => [c.id, c]));
  return rows.flatMap((r): DueItem[] => {
    if (r.itemType === "question") {
      const q = qMap.get(r.itemId);
      return q ? [{ reviewItemId: r.reviewItemId, kind: "question", topicTitle: r.topicTitle, question: q, lastReview: r.lastReview }] : [];
    }
    const c = cardMap.get(r.itemId);
    return c ? [{ reviewItemId: r.reviewItemId, kind: "flashcard", topicTitle: r.topicTitle, front: c.front, back: c.back, lastReview: r.lastReview }] : [];
  });
}

export type ReviewAnswer =
  | { reviewItemId: string; kind: "question"; optionId: string; confidence?: Confidence; responseMs?: number; combo: number }
  | { reviewItemId: string; kind: "flashcard"; grade: Grade; responseMs?: number; combo: number };

export async function answerReview(userId: string, a: ReviewAnswer) {
  const now = new Date();
  const [row] = await db
    .select({ item: reviewItems, state: reviewStates })
    .from(reviewItems)
    .innerJoin(reviewStates, eq(reviewStates.reviewItemId, reviewItems.id))
    .where(and(eq(reviewItems.id, a.reviewItemId), eq(reviewItems.userId, userId)));
  if (!row) throw new Error("Review item not found");

  let correct: boolean;
  let g: Grade;
  if (a.kind === "question") {
    const [opt] = await db
      .select({ isCorrect: questionOptions.isCorrect })
      .from(questionOptions)
      .where(and(eq(questionOptions.id, a.optionId), eq(questionOptions.questionId, row.item.itemId)));
    if (!opt) throw new Error("Option does not belong to question");
    correct = opt.isCorrect;
    g = gradeForAnswer({ correct, confidence: a.confidence, responseMs: a.responseMs });
  } else {
    g = a.grade;
    correct = g >= 3;
  }

  const before = reviveCard(row.state.fsrsCard);
  const { card, revlog } = await reviewCard(before, g, now);
  const intervalDays = row.state.lastReview ? (now.getTime() - row.state.lastReview.getTime()) / 86_400_000 : 0;
  const xp = xpFor({ kind: "answer", correct, tier: row.item.tier as 1 | 2 | 3, intervalDays, combo: correct ? a.combo + 1 : 0 });

  await db.transaction(async (tx) => {
    const cols = cardColumns(card);
    await tx
      .update(reviewStates)
      .set({ ...cols, fsrsCard: card, isLeech: cols.lapses >= 4 })
      .where(eq(reviewStates.reviewItemId, row.item.id));
    await tx.insert(reviewLogs).values({
      reviewItemId: row.item.id,
      userId,
      reviewedAt: now,
      rating: g,
      stateBefore: before.state,
      dueBefore: before.dueAt,
      stabilityBefore: before.stability,
      difficultyBefore: before.difficulty,
      scheduledDays: (card.scheduledDays as number | undefined) ?? null,
      responseMs: a.responseMs ?? null,
      confidence: a.kind === "question" ? (a.confidence ?? null) : null,
      wasCorrect: correct,
      fsrsRevlog: revlog,
    });
    if (a.kind === "question") {
      await tx.insert(questionAttempts).values({
        userId,
        questionId: row.item.itemId,
        context: "review",
        selectedOptionId: a.optionId,
        wasCorrect: correct,
        confidence: a.confidence ?? null,
        responseMs: a.responseMs ?? null,
      });
    }
    if (xp > 0) await tx.insert(xpTransactions).values({ userId, amount: xp, reason: "review", refType: "review_item", refId: row.item.id });
  });

  return { correct, xp, nextDue: cardColumns(card).due.toISOString() };
}

/** Called once when a review/rapid round finishes. */
export async function finishRound(userId: string, correct: number, total: number) {
  const now = new Date();
  const xp = xpFor({ kind: "rapid_round_done", correct, total });
  if (xp > 0) await db.insert(xpTransactions).values({ userId, amount: xp, reason: "round_complete" });
  await recordRound(userId, now, total);
  return { xp };
}

// ───────────────────────────── Stats (header chips, Home) ─────────────────────────────

export async function getLearnerStats(userId: string, timeZone?: string) {
  const now = new Date();
  const today = timeZone ? new Intl.DateTimeFormat("en-CA", { timeZone }).format(now) : await localDay(userId, now);
  const [[xpRow], days, due] = await Promise.all([
    db.select({ total: sum(xpTransactions.amount) }).from(xpTransactions).where(eq(xpTransactions.userId, userId)),
    db
      .select({ day: streakDays.day, qualified: streakDays.qualified })
      .from(streakDays)
      .where(and(eq(streakDays.userId, userId), sql`${streakDays.day} >= (${today}::date - 120)`))
      .orderBy(asc(streakDays.day)),
    countDue(userId, now),
  ]);
  const totalXp = Number(xpRow?.total ?? 0);
  const streak = computeStreak(days, today);
  const todayDone = days.some((d) => d.day === today && d.qualified);
  return { totalXp, level: levelFor(totalXp), streak: streak.streak, freezes: streak.freezesLeft, todayDone, dueCount: due };
}

/** Topics that have a playable lesson, with this user's part-by-part progress (Home "Ready to learn"). */
export async function listLessonsWithProgress(userId: string) {
  const rows = await db
    .select({
      slug: topics.slug,
      title: topics.title,
      subjectName: subjects.name,
      total: count(lessonSections.id),
      passed: sql<number>`count(${sectionProgress.lessonSectionId}) filter (where ${sectionProgress.status} = 'passed')`.mapWith(Number),
    })
    .from(lessons)
    .innerJoin(topics, eq(lessons.topicId, topics.id))
    .innerJoin(specialties, eq(topics.specialtyId, specialties.id))
    .innerJoin(subjects, eq(specialties.subjectId, subjects.id))
    .innerJoin(lessonSections, eq(lessonSections.lessonId, lessons.id))
    .leftJoin(sectionProgress, and(eq(sectionProgress.lessonSectionId, lessonSections.id), eq(sectionProgress.userId, userId)))
    .where(isNull(lessons.ownerId))
    .groupBy(topics.slug, topics.title, subjects.name, subjects.sortOrder)
    .orderBy(asc(subjects.sortOrder));
  return rows;
}

export type TopicState = "done" | "in_progress" | "ready" | "no_lesson";

/** Per-topic learning state for this user (only topics that have a lesson appear; others are "no_lesson"). */
export async function listTopicStates(userId: string): Promise<Map<string, { state: TopicState; passed: number; total: number }>> {
  const rows = await db
    .select({
      slug: topics.slug,
      total: count(lessonSections.id),
      passed: sql<number>`count(${sectionProgress.lessonSectionId}) filter (where ${sectionProgress.status} = 'passed')`.mapWith(Number),
    })
    .from(lessons)
    .innerJoin(topics, eq(lessons.topicId, topics.id))
    .innerJoin(lessonSections, eq(lessonSections.lessonId, lessons.id))
    .leftJoin(sectionProgress, and(eq(sectionProgress.lessonSectionId, lessonSections.id), eq(sectionProgress.userId, userId)))
    .where(isNull(lessons.ownerId))
    .groupBy(topics.slug);
  return new Map(
    rows.map((r) => [
      r.slug,
      { state: r.passed >= r.total ? "done" : r.passed > 0 ? "in_progress" : "ready", passed: r.passed, total: r.total },
    ]),
  );
}
