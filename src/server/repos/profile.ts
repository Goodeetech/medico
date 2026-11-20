import "server-only";
import { and, asc, eq, gte } from "drizzle-orm";
import { db } from "@/server/db/client";
import { exams, postings, subjects, userPostings, userProfiles } from "@/server/db/schema";

/** All functions take `userId` explicitly — there are no unscoped queries on user data. */

export async function getOrCreateProfile(userId: string) {
  const [existing] = await db.select().from(userProfiles).where(eq(userProfiles.userId, userId));
  if (existing) return existing;
  const [created] = await db
    .insert(userProfiles)
    .values({ userId })
    .onConflictDoNothing()
    .returning();
  return created ?? (await db.select().from(userProfiles).where(eq(userProfiles.userId, userId)))[0];
}

export async function updateProfile(
  userId: string,
  values: { displayName: string | null; institution: string | null; dailyGoalMinutes: number; aiMonthlyBudgetUsd: string },
) {
  await getOrCreateProfile(userId);
  await db.update(userProfiles).set(values).where(eq(userProfiles.userId, userId));
}

/** Every catalogue posting with this user's status for it (null = not set). */
export async function listPostingsForUser(userId: string) {
  return db
    .select({
      postingId: postings.id,
      postingName: postings.name,
      subjectName: subjects.name,
      subjectSlug: subjects.slug,
      isMajor: subjects.isMajor,
      status: userPostings.status,
      startDate: userPostings.startDate,
      endDate: userPostings.endDate,
    })
    .from(postings)
    .innerJoin(subjects, eq(postings.subjectId, subjects.id))
    .leftJoin(userPostings, and(eq(userPostings.postingId, postings.id), eq(userPostings.userId, userId)))
    .orderBy(asc(subjects.sortOrder), asc(postings.sortOrder));
}

export async function upsertUserPosting(
  userId: string,
  postingId: string,
  values: { status: "completed" | "current" | "upcoming" | null; startDate: string | null; endDate: string | null },
) {
  if (values.status === null) {
    await db
      .delete(userPostings)
      .where(and(eq(userPostings.userId, userId), eq(userPostings.postingId, postingId)));
    return;
  }
  await db
    .insert(userPostings)
    .values({ userId, postingId, status: values.status, startDate: values.startDate, endDate: values.endDate })
    .onConflictDoUpdate({
      target: [userPostings.userId, userPostings.postingId],
      set: { status: values.status, startDate: values.startDate, endDate: values.endDate },
    });
}

export async function listExams(userId: string, { upcomingOnly = false } = {}) {
  const today = new Date().toISOString().slice(0, 10);
  return db
    .select({
      id: exams.id,
      title: exams.title,
      kind: exams.kind,
      examDate: exams.examDate,
      subjectName: subjects.name,
    })
    .from(exams)
    .leftJoin(subjects, eq(exams.subjectId, subjects.id))
    .where(upcomingOnly ? and(eq(exams.userId, userId), gte(exams.examDate, today)) : eq(exams.userId, userId))
    .orderBy(asc(exams.examDate));
}

export async function addExam(
  userId: string,
  values: { title: string; kind: "posting_end" | "final_mb" | "osce" | "mock" | "other"; examDate: string; subjectId: string | null },
) {
  await db.insert(exams).values({ userId, ...values });
}

export async function deleteExam(userId: string, examId: string) {
  // The userId condition is what stops one user deleting another's exam.
  await db.delete(exams).where(and(eq(exams.id, examId), eq(exams.userId, userId)));
}
