/**
 * MEDICO database schema — Phase 1 (identity, settings, curriculum).
 * Later phases add their tables in new migrations (see docs/ARCHITECTURE.md §2).
 *
 * Conventions
 * - `owner_id` null  = shared catalogue content; set = private to that user.
 * - Every table has RLS enabled. The server connects with a privileged role (RLS bypassed),
 *   so all server access goes through user-scoped repositories; RLS is the second wall
 *   for anything reached with the browser Supabase client.
 */
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgPolicy,
  pgTable,
  primaryKey,
  real,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { authenticatedRole, authUid, authUsers } from "drizzle-orm/supabase";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

/** Catalogue rows (owner null) are readable by any signed-in user; owned rows only by the owner. */
const catalogueReadPolicy = (name: string) =>
  pgPolicy(`${name}_read`, {
    for: "select",
    to: authenticatedRole,
    using: sql`owner_id is null or owner_id = ${authUid}`,
  });
const ownerWritePolicy = (name: string) =>
  pgPolicy(`${name}_owner_write`, {
    for: "all",
    to: authenticatedRole,
    using: sql`owner_id = ${authUid}`,
    withCheck: sql`owner_id = ${authUid}`,
  });
/** Tables keyed by user_id: only that user can see or change their rows. */
const userOwnedPolicy = (name: string) =>
  pgPolicy(`${name}_own_rows`, {
    for: "all",
    to: authenticatedRole,
    using: sql`user_id = ${authUid}`,
    withCheck: sql`user_id = ${authUid}`,
  });
/** Pure catalogue tables with no owner column: read-only for signed-in users. */
const readOnlyPolicy = (name: string) =>
  pgPolicy(`${name}_read`, { for: "select", to: authenticatedRole, using: sql`true` });

// ───────────────────────────── Enums ─────────────────────────────

export const postingStatus = pgEnum("posting_status", ["completed", "current", "upcoming"]);
export const examKind = pgEnum("exam_kind", ["posting_end", "final_mb", "osce", "mock", "other"]);
export const lessonTemplate = pgEnum("lesson_template", [
  "clinical",
  "pharmacology",
  "radiology",
  "community",
  "skills",
  "basic_science",
]);
export const topicRelationKind = pgEnum("topic_relation_kind", [
  "prerequisite",
  "related",
  "contrast",
  "complication_of",
]);

// ───────────────────────────── Curriculum ─────────────────────────────

export const subjects = pgTable(
  "subjects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    /** Medicine, Surgery and Community Medicine get the highest planning priority. */
    isMajor: boolean("is_major").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    ownerId: uuid("owner_id").references(() => authUsers.id, { onDelete: "cascade" }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("subjects_slug_owner_uq").on(t.slug, sql`coalesce(${t.ownerId}, '00000000-0000-0000-0000-000000000000'::uuid)`),
    catalogueReadPolicy("subjects"),
    ownerWritePolicy("subjects"),
  ],
).enableRLS();

/** A rotation as taught by the school (e.g. "Medicine I"). Users attach status/dates via user_postings. */
export const postings = pgTable(
  "postings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    ownerId: uuid("owner_id").references(() => authUsers.id, { onDelete: "cascade" }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("postings_slug_owner_uq").on(t.slug, sql`coalesce(${t.ownerId}, '00000000-0000-0000-0000-000000000000'::uuid)`),
    index("postings_subject_idx").on(t.subjectId),
    catalogueReadPolicy("postings"),
    ownerWritePolicy("postings"),
  ],
).enableRLS();

export const specialties = pgTable(
  "specialties",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    ownerId: uuid("owner_id").references(() => authUsers.id, { onDelete: "cascade" }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("specialties_subject_slug_owner_uq").on(
      t.subjectId,
      t.slug,
      sql`coalesce(${t.ownerId}, '00000000-0000-0000-0000-000000000000'::uuid)`,
    ),
    catalogueReadPolicy("specialties"),
    ownerWritePolicy("specialties"),
  ],
).enableRLS();

/** Cross-cutting body systems (Cardiovascular, Renal, …). */
export const systems = pgTable(
  "systems",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    ...timestamps,
  },
  () => [readOnlyPolicy("systems")],
).enableRLS();

export const topics = pgTable(
  "topics",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    specialtyId: uuid("specialty_id")
      .notNull()
      .references(() => specialties.id, { onDelete: "cascade" }),
    systemId: uuid("system_id").references(() => systems.id, { onDelete: "set null" }),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    summary: text("summary"),
    difficulty: smallint("difficulty").notNull().default(3),
    lessonTemplate: lessonTemplate("lesson_template").notNull().default("clinical"),
    /** Sample/demo content must always be visibly labelled as such. */
    isSample: boolean("is_sample").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    ownerId: uuid("owner_id").references(() => authUsers.id, { onDelete: "cascade" }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("topics_slug_owner_uq").on(t.slug, sql`coalesce(${t.ownerId}, '00000000-0000-0000-0000-000000000000'::uuid)`),
    index("topics_specialty_idx").on(t.specialtyId),
    index("topics_system_idx").on(t.systemId),
    check("topics_difficulty_range", sql`${t.difficulty} between 1 and 5`),
    catalogueReadPolicy("topics"),
    ownerWritePolicy("topics"),
  ],
).enableRLS();

/** Many-to-many: a topic can belong to several postings (e.g. dermatology in Medicine and its own posting). */
export const postingTopics = pgTable(
  "posting_topics",
  {
    postingId: uuid("posting_id")
      .notNull()
      .references(() => postings.id, { onDelete: "cascade" }),
    topicId: uuid("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.postingId, t.topicId] }),
    index("posting_topics_topic_idx").on(t.topicId),
    readOnlyPolicy("posting_topics"),
  ],
).enableRLS();

export const subtopics = pgTable(
  "subtopics",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    topicId: uuid("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (t) => [index("subtopics_topic_idx").on(t.topicId), readOnlyPolicy("subtopics")],
).enableRLS();

/** Graph edges that drive interleaving and prerequisite gating. */
export const topicRelations = pgTable(
  "topic_relations",
  {
    fromTopicId: uuid("from_topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    toTopicId: uuid("to_topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    kind: topicRelationKind("kind").notNull(),
    strength: real("strength").notNull().default(1),
  },
  (t) => [
    primaryKey({ columns: [t.fromTopicId, t.toTopicId, t.kind] }),
    index("topic_relations_to_idx").on(t.toTopicId),
    check("topic_relations_no_self", sql`${t.fromTopicId} <> ${t.toTopicId}`),
    readOnlyPolicy("topic_relations"),
  ],
).enableRLS();

export const learningObjectives = pgTable(
  "learning_objectives",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    topicId: uuid("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    subtopicId: uuid("subtopic_id").references(() => subtopics.id, { onDelete: "set null" }),
    text: text("text").notNull(),
    bloomLevel: smallint("bloom_level"),
    sortOrder: integer("sort_order").notNull().default(0),
    ownerId: uuid("owner_id").references(() => authUsers.id, { onDelete: "cascade" }),
    ...timestamps,
  },
  (t) => [
    index("learning_objectives_topic_idx").on(t.topicId),
    catalogueReadPolicy("learning_objectives"),
    ownerWritePolicy("learning_objectives"),
  ],
).enableRLS();

// ───────────────────────────── User ─────────────────────────────

export const userProfiles = pgTable(
  "user_profiles",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    displayName: text("display_name"),
    institution: text("institution"),
    country: text("country").notNull().default("NG"),
    timezone: text("timezone").notNull().default("Africa/Lagos"),
    dailyGoalMinutes: smallint("daily_goal_minutes").notNull().default(30),
    aiMonthlyBudgetUsd: numeric("ai_monthly_budget_usd", { precision: 8, scale: 2 })
      .notNull()
      .default("30.00"),
    /** Never auto-advance into a new setup step without the user. */
    onboardedAt: timestamp("onboarded_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    check("user_profiles_daily_goal_range", sql`${t.dailyGoalMinutes} between 5 and 600`),
    userOwnedPolicy("user_profiles"),
  ],
).enableRLS();

export const userPostings = pgTable(
  "user_postings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    postingId: uuid("posting_id")
      .notNull()
      .references(() => postings.id, { onDelete: "cascade" }),
    status: postingStatus("status").notNull(),
    startDate: date("start_date"),
    endDate: date("end_date"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("user_postings_user_posting_uq").on(t.userId, t.postingId),
    check(
      "user_postings_dates_ordered",
      sql`${t.startDate} is null or ${t.endDate} is null or ${t.startDate} <= ${t.endDate}`,
    ),
    userOwnedPolicy("user_postings"),
  ],
).enableRLS();

export const exams = pgTable(
  "exams",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    subjectId: uuid("subject_id").references(() => subjects.id, { onDelete: "set null" }),
    kind: examKind("kind").notNull().default("other"),
    examDate: date("exam_date").notNull(),
    ...timestamps,
  },
  (t) => [index("exams_user_date_idx").on(t.userId, t.examDate), userOwnedPolicy("exams")],
).enableRLS();
