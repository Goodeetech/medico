import "server-only";
import { and, asc, count, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { deckParts, lessonSections, lessons, postings, sectionProgress, slideDecks, slidePages, subjects, topics, userPostings } from "@/server/db/schema";
import { cleanSlideText, splitIntoParts } from "@/server/slides/parts";
import { loadLessonBody } from "./learning";

/** Limits keep one save well under the 1 MB server-action body cap. */
export const DECK_LIMITS = { maxSlides: 250, maxCharsPerSlide: 4000, maxTotalChars: 400_000 } as const;

export async function createDeck(userId: string, input: { title: string; fileName: string; subjectSlug: string; slides: string[] }) {
  const [subject] = await db.select({ id: subjects.id }).from(subjects).where(and(eq(subjects.slug, input.subjectSlug), isNull(subjects.ownerId)));
  if (!subject) throw new Error("Unknown subject");
  const slides = input.slides.slice(0, DECK_LIMITS.maxSlides).map((t) => cleanSlideText(t, DECK_LIMITS.maxCharsPerSlide));
  if (slides.length === 0 || slides.join("").length < 200) throw new Error("No readable text");
  const parts = splitIntoParts(slides.map((t) => t.length));

  return db.transaction(async (tx) => {
    const [deck] = await tx
      .insert(slideDecks)
      .values({ userId, title: input.title, fileName: input.fileName, subjectId: subject.id, slideCount: slides.length })
      .returning({ id: slideDecks.id });
    await tx.insert(slidePages).values(slides.map((text, i) => ({ deckId: deck.id, userId, n: i + 1, text })));
    await tx.insert(deckParts).values(parts.map((p) => ({ deckId: deck.id, userId, ...p })));
    return deck.id;
  });
}

/** Subjects for the upload form, with the user's current posting first. */
export async function listDeckSubjects(userId: string) {
  const [rows, current] = await Promise.all([
    db.select({ slug: subjects.slug, name: subjects.name }).from(subjects).where(isNull(subjects.ownerId)).orderBy(asc(subjects.sortOrder)),
    db
      .select({ slug: subjects.slug })
      .from(userPostings)
      .innerJoin(postings, eq(userPostings.postingId, postings.id))
      .innerJoin(subjects, eq(postings.subjectId, subjects.id))
      .where(and(eq(userPostings.userId, userId), eq(userPostings.status, "current")))
      .limit(1),
  ]);
  return { subjects: rows, defaultSlug: current[0]?.slug ?? rows[0]?.slug ?? "" };
}

/** Section progress (passed / total) per lesson, for the given lessons. */
async function lessonProgress(userId: string, lessonIds: string[]) {
  if (lessonIds.length === 0) return new Map<string, { passed: number; total: number }>();
  const rows = await db
    .select({
      lessonId: lessonSections.lessonId,
      total: count(lessonSections.id),
      passed: sql<number>`count(${sectionProgress.lessonSectionId}) filter (where ${sectionProgress.status} = 'passed')`.mapWith(Number),
    })
    .from(lessonSections)
    .leftJoin(sectionProgress, and(eq(sectionProgress.lessonSectionId, lessonSections.id), eq(sectionProgress.userId, userId)))
    .where(inArray(lessonSections.lessonId, lessonIds))
    .groupBy(lessonSections.lessonId);
  return new Map(rows.map((r) => [r.lessonId, { passed: r.passed, total: r.total }]));
}

export async function listDecks(userId: string) {
  const decks = await db
    .select({ id: slideDecks.id, title: slideDecks.title, slideCount: slideDecks.slideCount, createdAt: slideDecks.createdAt, subject: subjects.name })
    .from(slideDecks)
    .innerJoin(subjects, eq(slideDecks.subjectId, subjects.id))
    .where(eq(slideDecks.userId, userId))
    .orderBy(desc(slideDecks.createdAt));
  if (decks.length === 0) return [];
  const parts = await db
    .select({ deckId: deckParts.deckId, lessonId: deckParts.lessonId })
    .from(deckParts)
    .where(and(eq(deckParts.userId, userId), inArray(deckParts.deckId, decks.map((d) => d.id))));
  const progress = await lessonProgress(userId, parts.flatMap((p) => (p.lessonId ? [p.lessonId] : [])));
  return decks.map((d) => {
    const mine = parts.filter((p) => p.deckId === d.id);
    const done = mine.filter((p) => {
      const pr = p.lessonId ? progress.get(p.lessonId) : undefined;
      return pr && pr.total > 0 && pr.passed === pr.total;
    }).length;
    return { ...d, parts: mine.length, partsDone: done };
  });
}

export async function getDeck(userId: string, deckId: string) {
  const [deck] = await db
    .select({ id: slideDecks.id, title: slideDecks.title, fileName: slideDecks.fileName, slideCount: slideDecks.slideCount, subject: subjects.name })
    .from(slideDecks)
    .innerJoin(subjects, eq(slideDecks.subjectId, subjects.id))
    .where(and(eq(slideDecks.id, deckId), eq(slideDecks.userId, userId)));
  if (!deck) return null;
  const parts = await db
    .select({ partNo: deckParts.partNo, slideFrom: deckParts.slideFrom, slideTo: deckParts.slideTo, status: deckParts.status, title: deckParts.title, lessonId: deckParts.lessonId, topic: topics.title })
    .from(deckParts)
    .leftJoin(lessons, eq(lessons.id, deckParts.lessonId))
    .leftJoin(topics, eq(topics.id, lessons.topicId))
    .where(and(eq(deckParts.deckId, deckId), eq(deckParts.userId, userId)))
    .orderBy(asc(deckParts.partNo));
  const progress = await lessonProgress(userId, parts.flatMap((p) => (p.lessonId ? [p.lessonId] : [])));
  const firstLine = async (from: number, to: number) => {
    const rows = await db
      .select({ text: slidePages.text })
      .from(slidePages)
      .where(and(eq(slidePages.deckId, deckId), sql`${slidePages.n} between ${from} and ${to}`))
      .orderBy(asc(slidePages.n))
      .limit(3);
    return rows.map((r) => r.text.split("\n")[0]).filter(Boolean).join(" · ").slice(0, 140);
  };
  return {
    ...deck,
    parts: await Promise.all(
      parts.map(async (p) => ({
        ...p,
        preview: p.title ? null : await firstLine(p.slideFrom, p.slideTo),
        progress: p.lessonId ? (progress.get(p.lessonId) ?? { passed: 0, total: 0 }) : null,
      })),
    ),
  };
}

/** Everything the lesson player needs for one ready part of a deck. */
export async function getDeckPartPlayer(userId: string, deckId: string, partNo: number) {
  const [row] = await db
    .select({
      deckTitle: slideDecks.title,
      subject: subjects.name,
      partTitle: deckParts.title,
      lessonId: deckParts.lessonId,
      concerns: deckParts.concerns,
      slideCount: slideDecks.slideCount,
      parts: sql<number>`(select count(*) from deck_parts dp where dp.deck_id = ${slideDecks.id})`.mapWith(Number),
    })
    .from(deckParts)
    .innerJoin(slideDecks, eq(deckParts.deckId, slideDecks.id))
    .innerJoin(subjects, eq(slideDecks.subjectId, subjects.id))
    .where(and(eq(deckParts.deckId, deckId), eq(deckParts.partNo, partNo), eq(deckParts.userId, userId), eq(deckParts.status, "ready")));
  if (!row?.lessonId) return null;

  const [lesson] = await db
    .select({ intro: lessons.intro, topicId: lessons.topicId })
    .from(lessons)
    .where(and(eq(lessons.id, row.lessonId), eq(lessons.ownerId, userId)));
  if (!lesson) return null;
  const body = await loadLessonBody(userId, row.lessonId);

  // The slide text each section was taught from, so the student can see the original.
  const from = Math.min(...body.sections.map((s) => s.slideFrom ?? Infinity));
  const to = Math.max(...body.sections.map((s) => s.slideTo ?? -Infinity));
  const pages = Number.isFinite(from)
    ? await db
        .select({ n: slidePages.n, text: slidePages.text })
        .from(slidePages)
        .where(and(eq(slidePages.deckId, deckId), eq(slidePages.userId, userId), sql`${slidePages.n} between ${from} and ${to}`))
        .orderBy(asc(slidePages.n))
    : [];
  const concerns = row.concerns ?? [];

  return {
    deck: { id: deckId, title: row.deckTitle, subject: row.subject, partNo, parts: row.parts },
    lessonId: row.lessonId,
    title: row.partTitle ?? row.deckTitle,
    topicId: lesson.topicId,
    intro: lesson.intro,
    sections: body.sections.map((s) => ({
      ...s,
      slides: pages.filter((p) => s.slideFrom !== null && s.slideTo !== null && p.n >= s.slideFrom && p.n <= s.slideTo),
      concerns: concerns.filter((c) => s.slideFrom !== null && s.slideTo !== null && c.slide >= s.slideFrom && c.slide <= s.slideTo),
    })),
    boss: body.boss,
  };
}
