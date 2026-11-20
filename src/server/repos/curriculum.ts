import "server-only";
import { and, asc, count, eq, isNull, or } from "drizzle-orm";
import { db } from "@/server/db/client";
import { postingTopics, postings, specialties, subjects, systems, topicRelations, topics } from "@/server/db/schema";

/** Catalogue rows plus the user's own private additions. */
const visibleTo = (ownerCol: typeof subjects.ownerId | typeof topics.ownerId, userId: string) =>
  or(isNull(ownerCol), eq(ownerCol, userId));

export async function listSubjects(userId: string) {
  return db
    .select({
      id: subjects.id,
      slug: subjects.slug,
      name: subjects.name,
      description: subjects.description,
      isMajor: subjects.isMajor,
      topicCount: count(topics.id),
    })
    .from(subjects)
    .leftJoin(specialties, eq(specialties.subjectId, subjects.id))
    .leftJoin(topics, and(eq(topics.specialtyId, specialties.id), visibleTo(topics.ownerId, userId)))
    .where(visibleTo(subjects.ownerId, userId))
    .groupBy(subjects.id)
    .orderBy(asc(subjects.sortOrder));
}

export async function getSubjectWithTopics(userId: string, slug: string) {
  const [subject] = await db
    .select()
    .from(subjects)
    .where(and(eq(subjects.slug, slug), visibleTo(subjects.ownerId, userId)));
  if (!subject) return null;

  const rows = await db
    .select({
      specialtyId: specialties.id,
      specialtyName: specialties.name,
      topicId: topics.id,
      topicSlug: topics.slug,
      topicTitle: topics.title,
      difficulty: topics.difficulty,
      isSample: topics.isSample,
      systemName: systems.name,
    })
    .from(specialties)
    .leftJoin(topics, and(eq(topics.specialtyId, specialties.id), visibleTo(topics.ownerId, userId)))
    .leftJoin(systems, eq(topics.systemId, systems.id))
    .where(eq(specialties.subjectId, subject.id))
    .orderBy(asc(specialties.sortOrder), asc(topics.sortOrder));

  const groups = new Map<string, { id: string; name: string; topics: NonNullable<(typeof rows)[number]>[] }>();
  for (const row of rows) {
    const g = groups.get(row.specialtyId) ?? { id: row.specialtyId, name: row.specialtyName, topics: [] };
    if (row.topicId) g.topics.push(row);
    groups.set(row.specialtyId, g);
  }
  const subjectPostings = await db
    .select({ name: postings.name })
    .from(postings)
    .where(eq(postings.subjectId, subject.id))
    .orderBy(asc(postings.sortOrder));

  return { subject, postings: subjectPostings.map((p) => p.name), specialties: [...groups.values()] };
}

export async function getTopic(userId: string, slug: string) {
  const [topic] = await db
    .select({
      id: topics.id,
      slug: topics.slug,
      title: topics.title,
      summary: topics.summary,
      difficulty: topics.difficulty,
      lessonTemplate: topics.lessonTemplate,
      isSample: topics.isSample,
      specialtyName: specialties.name,
      subjectName: subjects.name,
      subjectSlug: subjects.slug,
      systemName: systems.name,
    })
    .from(topics)
    .innerJoin(specialties, eq(topics.specialtyId, specialties.id))
    .innerJoin(subjects, eq(specialties.subjectId, subjects.id))
    .leftJoin(systems, eq(topics.systemId, systems.id))
    .where(and(eq(topics.slug, slug), visibleTo(topics.ownerId, userId)));
  if (!topic) return null;

  const [outgoing, incoming, inPostings] = await Promise.all([
    db
      .select({ kind: topicRelations.kind, slug: topics.slug, title: topics.title })
      .from(topicRelations)
      .innerJoin(topics, eq(topicRelations.toTopicId, topics.id))
      .where(eq(topicRelations.fromTopicId, topic.id)),
    db
      .select({ kind: topicRelations.kind, slug: topics.slug, title: topics.title })
      .from(topicRelations)
      .innerJoin(topics, eq(topicRelations.fromTopicId, topics.id))
      .where(eq(topicRelations.toTopicId, topic.id)),
    db
      .select({ name: postings.name })
      .from(postingTopics)
      .innerJoin(postings, eq(postingTopics.postingId, postings.id))
      .where(eq(postingTopics.topicId, topic.id)),
  ]);

  // "prerequisite" from A→B means A must come before B; show it from B's side as "builds on".
  const prerequisites = incoming.filter((r) => r.kind === "prerequisite");
  const leadsTo = outgoing.filter((r) => r.kind === "prerequisite");
  const related = [...outgoing, ...incoming].filter((r) => r.kind !== "prerequisite");
  return { topic, prerequisites, leadsTo, related, postings: inPostings.map((p) => p.name) };
}

export async function listSubjectOptions(userId: string) {
  return db
    .select({ id: subjects.id, name: subjects.name })
    .from(subjects)
    .where(visibleTo(subjects.ownerId, userId))
    .orderBy(asc(subjects.sortOrder));
}

export async function countCatalogue() {
  const [row] = await db.select({ n: count() }).from(topics).where(isNull(topics.ownerId));
  return row?.n ?? 0;
}

