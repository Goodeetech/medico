import "server-only";
import { and, desc, eq, gte, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { getCase } from "@/server/clinical/cases";
import { db } from "@/server/db/client";
import {
  clinicalEncounters,
  encounterScores,
  flashcards,
  lessonSections,
  lessons,
  osceAttempts,
  questions,
  reviewItems,
  reviewLogs,
  reviewStates,
  sectionProgress,
  specialties,
  streakDays,
  subjects,
  teachBacks,
  topics,
  userProfiles,
} from "@/server/db/schema";
import { retrievability, reviveCard } from "@/server/learning/fsrs";
import { computeMastery, type AcademicLabel } from "@/server/learning/mastery";
import { activityGrid, calibration, calibrationNote, domainSkills } from "@/server/learning/progress";
import { getStation } from "@/server/osce/stations";
import { getLearnerStats } from "./learning";
import { learnedLessonIds, listDueChecks } from "./lesson-gates";
import { listExamHistory } from "./weekly-exam";

const DAY = 86_400_000;
/** Mastery is predicted recall a week ahead (§3.5), so a topic crammed today doesn't look mastered. */
const HORIZON_DAYS = 7;
/** A card below this chance of recall right now is "slipping". */
const SLIPPING = 0.7;
const RECENT_ENCOUNTERS = 10;

export type TopicProgress = {
  slug: string;
  title: string;
  subject: string;
  label: AcademicLabel;
  mastery: number;
  recall: number;
  understanding: number;
  application: number;
  itemsLearned: number;
  itemsAvailable: number;
  slipping: number;
  sectionsPassed: number;
  sectionsTotal: number;
  explainedBack: boolean;
  /** A lesson on this topic passed its 24-hour check. */
  learned: boolean;
};

export async function getProgress(userId: string) {
  const now = new Date();
  const [stats, [profile]] = await Promise.all([
    getLearnerStats(userId),
    db.select({ tz: userProfiles.timezone }).from(userProfiles).where(eq(userProfiles.userId, userId)),
  ]);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: profile?.tz ?? "Africa/Lagos" }).format(now);

  const [memory, lessonRows, encounterRows, osceRows, calibrationRows, dayRows, dueChecks, learnedIds, exams] = await Promise.all([
    // Every card in spaced repetition, with its topic.
    db
      .select({
        topicId: reviewItems.topicId,
        tier: reviewItems.tier,
        card: reviewStates.fsrsCard,
        slug: topics.slug,
        title: topics.title,
        subject: subjects.name,
      })
      .from(reviewItems)
      .innerJoin(reviewStates, eq(reviewStates.reviewItemId, reviewItems.id))
      .innerJoin(topics, eq(reviewItems.topicId, topics.id))
      .innerJoin(specialties, eq(topics.specialtyId, specialties.id))
      .innerJoin(subjects, eq(specialties.subjectId, subjects.id))
      .where(and(eq(reviewItems.userId, userId), eq(reviewStates.isSuspended, false))),
    // Lesson progress per topic (catalogue lessons and the student's own).
    db
      .select({
        topicId: lessons.topicId,
        lessonId: lessons.id,
        slug: topics.slug,
        title: topics.title,
        subject: subjects.name,
        total: sql<number>`count(distinct ${lessonSections.id})`.mapWith(Number),
        passed: sql<number>`count(distinct ${sectionProgress.lessonSectionId}) filter (where ${sectionProgress.status} = 'passed')`.mapWith(Number),
        explained: sql<boolean>`coalesce(bool_or(${teachBacks.passed}), false)`.mapWith(Boolean),
      })
      .from(lessons)
      .innerJoin(topics, eq(lessons.topicId, topics.id))
      .innerJoin(specialties, eq(topics.specialtyId, specialties.id))
      .innerJoin(subjects, eq(specialties.subjectId, subjects.id))
      .innerJoin(lessonSections, eq(lessonSections.lessonId, lessons.id))
      .leftJoin(sectionProgress, and(eq(sectionProgress.lessonSectionId, lessonSections.id), eq(sectionProgress.userId, userId)))
      .leftJoin(teachBacks, and(eq(teachBacks.lessonId, lessons.id), eq(teachBacks.userId, userId)))
      .where(or(isNull(lessons.ownerId), eq(lessons.ownerId, userId)))
      .groupBy(lessons.topicId, lessons.id, topics.slug, topics.title, subjects.name),
    // Checklist results from the most recent scored clerking cases.
    db
      .select({ id: clinicalEncounters.id, slug: clinicalEncounters.caseSlug, score: clinicalEncounters.score, mode: clinicalEncounters.mode, endedAt: clinicalEncounters.endedAt })
      .from(clinicalEncounters)
      .where(and(eq(clinicalEncounters.userId, userId), eq(clinicalEncounters.status, "scored")))
      .orderBy(desc(clinicalEncounters.endedAt))
      .limit(RECENT_ENCOUNTERS),
    db
      .select({ slug: osceAttempts.stationSlug, score: osceAttempts.score, sequence: osceAttempts.sequenceScore, endedAt: osceAttempts.endedAt })
      .from(osceAttempts)
      .where(and(eq(osceAttempts.userId, userId), eq(osceAttempts.status, "scored")))
      .orderBy(desc(osceAttempts.endedAt)),
    db
      .select({ confidence: reviewLogs.confidence, correct: reviewLogs.wasCorrect })
      .from(reviewLogs)
      .where(and(eq(reviewLogs.userId, userId), isNotNull(reviewLogs.confidence), isNotNull(reviewLogs.wasCorrect), gte(reviewLogs.reviewedAt, new Date(now.getTime() - 90 * DAY)))),
    db
      .select({ day: streakDays.day, items: streakDays.itemsAnswered })
      .from(streakDays)
      .where(and(eq(streakDays.userId, userId), sql`${streakDays.day} >= (${today}::date - 90)`)),
    listDueChecks(userId, now),
    learnedLessonIds(userId),
    listExamHistory(userId),
  ]);

  // ── Memory: recall now and a week ahead, per card ──
  const weekAhead = new Date(now.getTime() + HORIZON_DAYS * DAY);
  const cards = await Promise.all(
    memory.map(async (m) => {
      const card = reviveCard(m.card);
      return { ...m, now: await retrievability(card, now), ahead: await retrievability(card, weekAhead) };
    }),
  );
  const memoryStrength = cards.length ? cards.reduce((s, c) => s + c.now, 0) / cards.length : null;

  // ── Topics: union of topics with cards and topics with lesson progress ──
  const topicIds = [...new Set([...cards.map((c) => c.topicId), ...lessonRows.filter((l) => l.passed > 0).map((l) => l.topicId)])];
  const [available, longSuccess] = topicIds.length
    ? await Promise.all([
        // Items a student could have in review for these topics (coverage denominator).
        db
          .select({ topicId: sql<string>`t.topic_id`, n: sql<number>`count(*)`.mapWith(Number) })
          .from(
            sql`(select ${questions.topicId} as topic_id from ${questions} where ${inArray(questions.topicId, topicIds)} and (${questions.ownerId} is null or ${questions.ownerId} = ${userId}) and ${questions.lessonSectionId} is not null
                 union all
                 select ${flashcards.topicId} from ${flashcards} where ${inArray(flashcards.topicId, topicIds)} and (${flashcards.ownerId} is null or ${flashcards.ownerId} = ${userId})) as t`,
          )
          .groupBy(sql`t.topic_id`),
        // Topics with a successful review of a memory at least 3 weeks old (long-term retention).
        db
          .selectDistinct({ topicId: reviewItems.topicId })
          .from(reviewLogs)
          .innerJoin(reviewItems, eq(reviewLogs.reviewItemId, reviewItems.id))
          .where(and(eq(reviewLogs.userId, userId), gte(reviewLogs.rating, 3), gte(reviewLogs.stabilityBefore, 21), inArray(reviewItems.topicId, topicIds))),
      ])
    : [[], []];
  const availableBy = new Map(available.map((a) => [a.topicId, a.n]));
  const longBy = new Set(longSuccess.map((l) => l.topicId));

  const topicsOut: TopicProgress[] = topicIds.map((id) => {
    const mine = cards.filter((c) => c.topicId === id);
    const lessonsHere = lessonRows.filter((l) => l.topicId === id);
    const meta = mine[0] ?? lessonsHere[0];
    const itemsAvailable = Math.max(availableBy.get(id) ?? 0, mine.length);
    const m = computeMastery({
      items: mine.map((c) => ({ tier: (c.tier as 1 | 2 | 3) ?? 1, difficulty: 3, p: c.ahead })),
      knowledgePoints: itemsAvailable,
      knowledgePointsTested: mine.length,
      hasLongIntervalSuccess: longBy.has(id),
    });
    return {
      slug: meta.slug,
      title: meta.title,
      subject: meta.subject,
      label: m.label,
      mastery: m.academicMastery,
      recall: m.recall,
      understanding: m.understanding,
      application: m.application,
      itemsLearned: mine.length,
      itemsAvailable,
      slipping: mine.filter((c) => c.now < SLIPPING).length,
      sectionsPassed: lessonsHere.reduce((s, l) => s + l.passed, 0),
      sectionsTotal: lessonsHere.reduce((s, l) => s + l.total, 0),
      explainedBack: lessonsHere.some((l) => l.explained),
      learned: lessonsHere.some((l) => learnedIds.has(l.lessonId)),
    };
  });
  topicsOut.sort((a, b) => a.mastery - b.mastery || b.slipping - a.slipping);

  // ── Clinical skill by domain, from the rubric of each recent case ──
  const scoreRows = encounterRows.length
    ? await db
        .select({ encounterId: encounterScores.encounterId, item: encounterScores.rubricItemId, awarded: encounterScores.awarded })
        .from(encounterScores)
        .where(and(eq(encounterScores.userId, userId), inArray(encounterScores.encounterId, encounterRows.map((e) => e.id))))
    : [];
  const slugOf = new Map(encounterRows.map((e) => [e.id, e.slug]));
  const domainRows = scoreRows.flatMap((r) => {
    const item = getCase(slugOf.get(r.encounterId) ?? "")?.rubric.find((x) => x.id === r.item);
    return item ? [{ domain: item.domain, awarded: r.awarded, weight: item.weight }] : [];
  });

  // ── OSCE: best per station, averages over all attempts ──
  const bestBy = new Map<string, { score: number; attempts: number }>();
  for (const o of osceRows) {
    const b = bestBy.get(o.slug) ?? { score: 0, attempts: 0 };
    bestBy.set(o.slug, { score: Math.max(b.score, o.score ?? 0), attempts: b.attempts + 1 });
  }
  const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);

  const cal = calibration(calibrationRows.map((r) => ({ confidence: r.confidence!, correct: r.correct! })));

  return {
    stats,
    dueChecks,
    exams: exams.map((e) => ({ id: e.id, weekStart: e.weekStart, score: e.score ?? 0, correct: e.correct ?? 0, total: e.total ?? 0 })),
    memory: { cards: cards.length, strength: memoryStrength, slipping: cards.filter((c) => c.now < SLIPPING).length },
    topics: topicsOut,
    clinical: {
      cases: encounterRows.length,
      domains: domainSkills(domainRows),
      recent: encounterRows.slice(0, 5).map((e) => ({ title: getCase(e.slug)?.title ?? e.slug, score: e.score ?? 0, exam: e.mode === "exam", at: e.endedAt })),
    },
    osce: {
      attempts: osceRows.length,
      average: avg(osceRows.map((o) => o.score ?? 0)),
      sequence: avg(osceRows.map((o) => o.sequence ?? 0)),
      stations: [...bestBy.entries()].map(([slug, b]) => ({ slug, title: getStation(slug)?.title ?? slug, best: b.score, attempts: b.attempts })).sort((a, b) => a.best - b.best),
    },
    calibration: cal ? { levels: cal, note: calibrationNote(cal) } : null,
    activity: activityGrid(dayRows.map((d) => ({ day: d.day, items: d.items })), today, 12),
  };
}

export type ProgressData = Awaited<ReturnType<typeof getProgress>>;
