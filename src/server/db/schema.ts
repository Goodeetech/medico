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
  jsonb,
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

// ═════════════════════════ Phase 2: content & learning engine ═════════════════════════
// See docs/ARCHITECTURE.md §2.3 (content), §2.5 (engine), §2.8 (motivation), §3.9 (gates).

export const contentStatus = pgEnum("content_status", [
  "ai_draft",
  "source_grounded",
  "user_reviewed",
  "expert_reviewed",
  "flagged",
  "retired",
]);
export const riskLevel = pgEnum("risk_level", ["normal", "high"]);
export const questionType = pgEnum("question_type", ["mcq", "saq", "cloze", "mechanism", "compare", "vignette", "management"]);
export const reviewItemType = pgEnum("review_item_type", ["flashcard", "question"]);
export const sectionStatus = pgEnum("section_status", ["locked", "open", "passed", "stuck"]);
export const topicStatus = pgEnum("topic_status", ["locked", "available", "in_progress", "learned_pending", "learned"]);
export const attemptContext = pgEnum("attempt_context", ["checkpoint", "review", "rapid_round", "boss", "practice", "delayed_check", "weekly_exam"]);

// ── Content (catalogue when owner_id is null) ──

export const lessons = pgTable(
  "lessons",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    topicId: uuid("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    version: integer("version").notNull().default(1),
    status: contentStatus("status").notNull().default("ai_draft"),
    /** Short plain-English hook shown before the lesson starts. */
    intro: text("intro"),
    generatedByModel: text("generated_by_model"),
    ownerId: uuid("owner_id").references(() => authUsers.id, { onDelete: "cascade" }),
    ...timestamps,
  },
  (t) => [
    // One catalogue lesson per topic version; private (slide) lessons may share a topic.
    uniqueIndex("lessons_topic_version_catalogue_uq").on(t.topicId, t.version).where(sql`${t.ownerId} is null`),
    index("lessons_owner_idx").on(t.ownerId),
    catalogueReadPolicy("lessons"),
    ownerWritePolicy("lessons"),
  ],
).enableRLS();

export const lessonSections = pgTable(
  "lesson_sections",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    seq: smallint("seq").notNull(),
    /** definition, pathophysiology, presentation, investigations, management, pearls, ... */
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    bodyMd: text("body_md").notNull(),
    /** For lessons built from the user's slides: the slide range this section teaches. */
    slideFrom: smallint("slide_from"),
    slideTo: smallint("slide_to"),
    riskLevel: riskLevel("risk_level").notNull().default("normal"),
    /** Set when the section (text + its questions) was fact-checked against trusted sources. */
    checkedAt: timestamp("checked_at", { withTimezone: true }),
    /** verified · corrected · unverifiable */
    checkResult: text("check_result"),
    ...timestamps,
  },
  (t) => [uniqueIndex("lesson_sections_lesson_seq_uq").on(t.lessonId, t.seq), readOnlyPolicy("lesson_sections")],
).enableRLS();

/** Trusted web sources a lesson section was checked against (shown as "Checked against"). */
export const lessonSectionSources = pgTable(
  "lesson_section_sources",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    lessonSectionId: uuid("lesson_section_id")
      .notNull()
      .references(() => lessonSections.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    url: text("url").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("lesson_section_sources_section_idx").on(t.lessonSectionId), readOnlyPolicy("lesson_section_sources")],
).enableRLS();

export const knowledgePoints = pgTable(
  "knowledge_points",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    topicId: uuid("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    lessonSectionId: uuid("lesson_section_id").references(() => lessonSections.id, { onDelete: "set null" }),
    statement: text("statement").notNull(),
    tierHint: smallint("tier_hint").notNull().default(1),
    ownerId: uuid("owner_id").references(() => authUsers.id, { onDelete: "cascade" }),
    ...timestamps,
  },
  (t) => [
    index("knowledge_points_topic_idx").on(t.topicId),
    check("knowledge_points_tier", sql`${t.tierHint} between 1 and 3`),
    catalogueReadPolicy("knowledge_points"),
    ownerWritePolicy("knowledge_points"),
  ],
).enableRLS();

export const questions = pgTable(
  "questions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    topicId: uuid("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    knowledgePointId: uuid("knowledge_point_id").references(() => knowledgePoints.id, { onDelete: "set null" }),
    /** Set when the question is a checkpoint for a lesson section (§3.9 gate 1). */
    lessonSectionId: uuid("lesson_section_id").references(() => lessonSections.id, { onDelete: "set null" }),
    /** The lesson this question belongs to (needed for boss questions, which have no section). */
    lessonId: uuid("lesson_id").references(() => lessons.id, { onDelete: "cascade" }),
    type: questionType("type").notNull(),
    /** 1 recall, 2 understanding, 3 application */
    tier: smallint("tier").notNull(),
    stem: text("stem").notNull(),
    /** Model answer for free-text types (saq, cloze, mechanism, ...). */
    answerText: text("answer_text"),
    explanation: text("explanation").notNull(),
    difficulty: smallint("difficulty").notNull().default(3),
    status: contentStatus("status").notNull().default("ai_draft"),
    generatedByModel: text("generated_by_model"),
    ownerId: uuid("owner_id").references(() => authUsers.id, { onDelete: "cascade" }),
    ...timestamps,
  },
  (t) => [
    index("questions_topic_idx").on(t.topicId),
    index("questions_section_idx").on(t.lessonSectionId),
    index("questions_lesson_idx").on(t.lessonId),
    check("questions_tier", sql`${t.tier} between 1 and 3`),
    check("questions_difficulty", sql`${t.difficulty} between 1 and 5`),
    catalogueReadPolicy("questions"),
    ownerWritePolicy("questions"),
  ],
).enableRLS();

export const questionOptions = pgTable(
  "question_options",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    text: text("text").notNull(),
    isCorrect: boolean("is_correct").notNull().default(false),
    /** Why this option is right or wrong: shown as instant feedback. */
    rationale: text("rationale"),
    misconceptionTag: text("misconception_tag"),
    sortOrder: smallint("sort_order").notNull().default(0),
  },
  (t) => [index("question_options_question_idx").on(t.questionId), readOnlyPolicy("question_options")],
).enableRLS();

export const flashcards = pgTable(
  "flashcards",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    topicId: uuid("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    knowledgePointId: uuid("knowledge_point_id").references(() => knowledgePoints.id, { onDelete: "set null" }),
    /** The lesson that introduced this card. */
    lessonId: uuid("lesson_id").references(() => lessons.id, { onDelete: "cascade" }),
    front: text("front").notNull(),
    back: text("back").notNull(),
    cardType: text("card_type").notNull().default("basic"),
    status: contentStatus("status").notNull().default("ai_draft"),
    generatedByModel: text("generated_by_model"),
    ownerId: uuid("owner_id").references(() => authUsers.id, { onDelete: "cascade" }),
    ...timestamps,
  },
  (t) => [index("flashcards_topic_idx").on(t.topicId), index("flashcards_lesson_idx").on(t.lessonId), catalogueReadPolicy("flashcards"), ownerWritePolicy("flashcards")],
).enableRLS();

// ── Spaced repetition: one FSRS card per user per item ──

export const reviewItems = pgTable(
  "review_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    itemType: reviewItemType("item_type").notNull(),
    itemId: uuid("item_id").notNull(),
    /** Denormalised so mastery and planning never join through content tables. */
    topicId: uuid("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    tier: smallint("tier").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("review_items_user_item_uq").on(t.userId, t.itemType, t.itemId),
    index("review_items_user_topic_idx").on(t.userId, t.topicId),
    userOwnedPolicy("review_items"),
  ],
).enableRLS();

export const reviewStates = pgTable(
  "review_states",
  {
    reviewItemId: uuid("review_item_id")
      .primaryKey()
      .references(() => reviewItems.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    /** ts-fsrs State: 0 new, 1 learning, 2 review, 3 relearning */
    state: smallint("state").notNull(),
    due: timestamp("due", { withTimezone: true }).notNull(),
    stability: real("stability").notNull(),
    difficulty: real("difficulty").notNull(),
    reps: integer("reps").notNull().default(0),
    lapses: integer("lapses").notNull().default(0),
    lastReview: timestamp("last_review", { withTimezone: true }),
    firstLearnedAt: timestamp("first_learned_at", { withTimezone: true }),
    isSuspended: boolean("is_suspended").notNull().default(false),
    isLeech: boolean("is_leech").notNull().default(false),
    /** Exact scheduler card (incl. FSRS-7 fields) for lossless rehydration; the columns above mirror it for indexing. */
    fsrsCard: jsonb("fsrs_card").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    // "What is due for this user?" is a range scan on this partial index (§3.11).
    index("review_states_user_due_idx").on(t.userId, t.due).where(sql`not ${t.isSuspended}`),
    userOwnedPolicy("review_states"),
  ],
).enableRLS();

/** Append-only: a card's state can always be rebuilt from its logs. */
export const reviewLogs = pgTable(
  "review_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reviewItemId: uuid("review_item_id")
      .notNull()
      .references(() => reviewItems.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }).notNull(),
    rating: smallint("rating").notNull(),
    stateBefore: smallint("state_before").notNull(),
    dueBefore: timestamp("due_before", { withTimezone: true }),
    stabilityBefore: real("stability_before"),
    difficultyBefore: real("difficulty_before"),
    scheduledDays: real("scheduled_days"),
    responseMs: integer("response_ms"),
    confidence: smallint("confidence"),
    wasCorrect: boolean("was_correct"),
    fsrsRevlog: jsonb("fsrs_revlog").notNull(),
  },
  (t) => [
    index("review_logs_user_time_idx").on(t.userId, t.reviewedAt),
    index("review_logs_item_idx").on(t.reviewItemId),
    check("review_logs_rating", sql`${t.rating} between 1 and 4`),
    userOwnedPolicy("review_logs"),
  ],
).enableRLS();

export const questionAttempts = pgTable(
  "question_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    context: attemptContext("context").notNull(),
    selectedOptionId: uuid("selected_option_id").references(() => questionOptions.id, { onDelete: "set null" }),
    answerText: text("answer_text"),
    wasCorrect: boolean("was_correct").notNull(),
    confidence: smallint("confidence"),
    responseMs: integer("response_ms"),
    aiFeedback: text("ai_feedback"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("question_attempts_user_time_idx").on(t.userId, t.createdAt), userOwnedPolicy("question_attempts")],
).enableRLS();

// ── Mastery gates (§3.9) ──

export const sectionProgress = pgTable(
  "section_progress",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    lessonSectionId: uuid("lesson_section_id")
      .notNull()
      .references(() => lessonSections.id, { onDelete: "cascade" }),
    status: sectionStatus("status").notNull().default("open"),
    attempts: smallint("attempts").notNull().default(0),
    passedAt: timestamp("passed_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [primaryKey({ columns: [t.userId, t.lessonSectionId] }), userOwnedPolicy("section_progress")],
).enableRLS();

export const topicProgress = pgTable(
  "topic_progress",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    topicId: uuid("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    status: topicStatus("status").notNull().default("in_progress"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    teachBackScore: real("teach_back_score"),
    vignettePassedAt: timestamp("vignette_passed_at", { withTimezone: true }),
    delayedCheckDueAt: timestamp("delayed_check_due_at", { withTimezone: true }),
    delayedCheckPassedAt: timestamp("delayed_check_passed_at", { withTimezone: true }),
    learnedAt: timestamp("learned_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [primaryKey({ columns: [t.userId, t.topicId] }), userOwnedPolicy("topic_progress")],
).enableRLS();

export const gateOverrides = pgTable(
  "gate_overrides",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    topicId: uuid("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    gate: text("gate").notNull(),
    reason: text("reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("gate_overrides_user_topic_idx").on(t.userId, t.topicId), userOwnedPolicy("gate_overrides")],
).enableRLS();

// ── Motivation (§2.8, §3.12) ──

/** XP is a ledger, never a mutable counter. */
export const xpTransactions = pgTable(
  "xp_transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    amount: integer("amount").notNull(),
    reason: text("reason").notNull(),
    refType: text("ref_type"),
    refId: uuid("ref_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("xp_transactions_user_time_idx").on(t.userId, t.createdAt), userOwnedPolicy("xp_transactions")],
).enableRLS();

export const streakDays = pgTable(
  "streak_days",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    /** Local calendar date in the user's timezone. */
    day: date("day").notNull(),
    roundsCompleted: smallint("rounds_completed").notNull().default(0),
    itemsAnswered: integer("items_answered").notNull().default(0),
    qualified: boolean("qualified").notNull().default(false),
    freezeUsed: boolean("freeze_used").notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] }), userOwnedPolicy("streak_days")],
).enableRLS();

// ── AI usage (drives the monthly budget guard, §4.1) ──

export const aiUsage = pgTable(
  "ai_usage",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    feature: text("feature").notNull(),
    model: text("model").notNull(),
    inputTokens: integer("input_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    /** Estimate from configured prices; the provider's invoice is the source of truth. */
    costUsd: numeric("cost_usd", { precision: 10, scale: 6 }).notNull().default("0"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("ai_usage_user_time_idx").on(t.userId, t.createdAt), userOwnedPolicy("ai_usage")],
).enableRLS();

// ═════════════════════════ Clinical simulator (§5) ═════════════════════════
// Case scripts are versioned code (src/server/clinical/cases.ts) while they are hand-curated;
// encounters reference them by slug + version.

export const encounterMode = pgEnum("encounter_mode", ["learning", "exam"]);
export const encounterStatus = pgEnum("encounter_status", ["active", "scored", "abandoned"]);
export const clinicalActionKind = pgEnum("clinical_action_kind", ["message", "examine", "investigate", "submit"]);

export const clinicalEncounters = pgTable(
  "clinical_encounters",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    caseSlug: text("case_slug").notNull(),
    caseVersion: integer("case_version").notNull(),
    mode: encounterMode("mode").notNull().default("learning"),
    timeLimitS: integer("time_limit_s"),
    status: encounterStatus("status").notNull().default("active"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    diagnosis: text("diagnosis"),
    plan: text("plan"),
    /** Final score 0–1 after the critical-item cap; raw is before the cap. */
    score: real("score"),
    rawScore: real("raw_score"),
    judgeSummary: text("judge_summary"),
  },
  (t) => [index("clinical_encounters_user_time_idx").on(t.userId, t.startedAt), userOwnedPolicy("clinical_encounters")],
).enableRLS();

/** One row per student action (message, examination, investigation, submission). */
export const clinicalActions = pgTable(
  "clinical_actions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    encounterId: uuid("encounter_id")
      .notNull()
      .references(() => clinicalEncounters.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    seq: integer("seq").notNull(),
    kind: clinicalActionKind("kind").notNull(),
    /** The student's text, or the examined system / investigation code. */
    input: text("input").notNull(),
    /** Patient reply, findings or result shown to the student. */
    output: text("output").notNull(),
    turnKind: text("turn_kind"),
    revealedFactKeys: text("revealed_fact_keys").array().notNull().default(sql`'{}'::text[]`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("clinical_actions_encounter_seq_uq").on(t.encounterId, t.seq),
    userOwnedPolicy("clinical_actions"),
  ],
).enableRLS();

export const encounterScores = pgTable(
  "encounter_scores",
  {
    encounterId: uuid("encounter_id")
      .notNull()
      .references(() => clinicalEncounters.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    rubricItemId: text("rubric_item_id").notNull(),
    awarded: boolean("awarded").notNull(),
    /** Quote from the transcript supporting a judged award (judged items need evidence). */
    evidence: text("evidence"),
  },
  (t) => [primaryKey({ columns: [t.encounterId, t.rubricItemId] }), userOwnedPolicy("encounter_scores")],
).enableRLS();

// ═════════════════════════ OSCE (§6) ═════════════════════════
// Stations are versioned code (src/server/osce/stations.ts); attempts reference slug + version.

export const osceAttempts = pgTable(
  "osce_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    stationSlug: text("station_slug").notNull(),
    stationVersion: integer("station_version").notNull(),
    status: encounterStatus("status").notNull().default("active"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    score: real("score"),
    rawScore: real("raw_score"),
    sequenceScore: real("sequence_score"),
    /** Examiner's global rating 1–5. */
    globalRating: smallint("global_rating"),
    examinerComment: text("examiner_comment"),
  },
  (t) => [index("osce_attempts_user_time_idx").on(t.userId, t.startedAt), userOwnedPolicy("osce_attempts")],
).enableRLS();

/** One row per narrated step or answer. */
export const osceActions = pgTable(
  "osce_actions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    attemptId: uuid("attempt_id")
      .notNull()
      .references(() => osceAttempts.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    seq: integer("seq").notNull(),
    /** narrate · answer */
    kind: text("kind").notNull(),
    input: text("input").notNull(),
    output: text("output").notNull(),
    /** Steps recognised in this narration, in the order performed. */
    stepKeys: text("step_keys").array().notNull().default(sql`'{}'::text[]`),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("osce_actions_attempt_seq_uq").on(t.attemptId, t.seq), userOwnedPolicy("osce_actions")],
).enableRLS();

export const osceScores = pgTable(
  "osce_scores",
  {
    attemptId: uuid("attempt_id")
      .notNull()
      .references(() => osceAttempts.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    /** step:<key> or question:<id> */
    itemId: text("item_id").notNull(),
    awarded: boolean("awarded").notNull(),
    evidence: text("evidence"),
  },
  (t) => [primaryKey({ columns: [t.attemptId, t.itemId] }), userOwnedPolicy("osce_scores")],
).enableRLS();

// ───────────────────────────── Read with me: the user's own slides (§3.10) ─────────────────────────────

/** A lecture deck. The file itself is never uploaded; only its extracted slide text is stored. */
export const slideDecks = pgTable(
  "slide_decks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    fileName: text("file_name").notNull(),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    slideCount: smallint("slide_count").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("slide_decks_user_time_idx").on(t.userId, t.createdAt), userOwnedPolicy("slide_decks")],
).enableRLS();

export const slidePages = pgTable(
  "slide_pages",
  {
    deckId: uuid("deck_id")
      .notNull()
      .references(() => slideDecks.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    n: smallint("n").notNull(),
    text: text("text").notNull(),
  },
  (t) => [primaryKey({ columns: [t.deckId, t.n] }), userOwnedPolicy("slide_pages")],
).enableRLS();

export const deckPartStatus = pgEnum("deck_part_status", ["pending", "generating", "ready", "failed"]);

/** A deck is studied in parts of consecutive slides; each part becomes one private lesson, generated on demand. */
export const deckParts = pgTable(
  "deck_parts",
  {
    deckId: uuid("deck_id")
      .notNull()
      .references(() => slideDecks.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    partNo: smallint("part_no").notNull(),
    slideFrom: smallint("slide_from").notNull(),
    slideTo: smallint("slide_to").notNull(),
    status: deckPartStatus("status").notNull().default("pending"),
    title: text("title"),
    lessonId: uuid("lesson_id").references(() => lessons.id, { onDelete: "set null" }),
    /** AI notes where a slide seems to disagree with standard texts: [{ slide, note }]. Not a fact-check. */
    concerns: jsonb("concerns").$type<{ slide: number; note: string }[]>(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [primaryKey({ columns: [t.deckId, t.partNo] }), userOwnedPolicy("deck_parts")],
).enableRLS();

// ───────────────────────────── AI tutor & teach-back (§2.6, §3.9 gate 2) ─────────────────────────────

/** A tutor conversation, optionally anchored to the lesson section it was opened from. */
export const tutorThreads = pgTable(
  "tutor_threads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    lessonSectionId: uuid("lesson_section_id").references(() => lessonSections.id, { onDelete: "set null" }),
    topicId: uuid("topic_id").references(() => topics.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    ...timestamps,
  },
  (t) => [
    index("tutor_threads_user_time_idx").on(t.userId, t.updatedAt),
    index("tutor_threads_user_section_idx").on(t.userId, t.lessonSectionId),
    userOwnedPolicy("tutor_threads"),
  ],
).enableRLS();

export const tutorMessages = pgTable(
  "tutor_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    threadId: uuid("thread_id")
      .notNull()
      .references(() => tutorThreads.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    /** user · assistant */
    role: text("role").notNull(),
    content: text("content").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("tutor_messages_thread_time_idx").on(t.threadId, t.createdAt), check("tutor_messages_role", sql`${t.role} in ('user', 'assistant')`), userOwnedPolicy("tutor_messages")],
).enableRLS();

/** "Explain it back": the student's own explanation of a lesson, marked by the reasoning model. */
export const teachBacks = pgTable(
  "teach_backs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    answer: text("answer").notNull(),
    score: real("score").notNull(),
    passed: boolean("passed").notNull(),
    feedback: jsonb("feedback").$type<{ covered: string[]; missed: string[]; misconceptions: string[]; fix: string }>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("teach_backs_user_lesson_idx").on(t.userId, t.lessonId), userOwnedPolicy("teach_backs")],
).enableRLS();

/**
 * Lesson exit gate (§3.9 gate 2), per student per lesson (catalogue or their own slides):
 * all sections passed + explain-back passed → "learned, pending" with a check booked 24 h later;
 * passing that delayed check → learned.
 */
export const lessonGates = pgTable(
  "lesson_gates",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    pendingSince: timestamp("pending_since", { withTimezone: true }).notNull().defaultNow(),
    checkDueAt: timestamp("check_due_at", { withTimezone: true }).notNull(),
    checkAttempts: smallint("check_attempts").notNull().default(0),
    learnedAt: timestamp("learned_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [primaryKey({ columns: [t.userId, t.lessonId] }), index("lesson_gates_user_due_idx").on(t.userId, t.checkDueAt), userOwnedPolicy("lesson_gates")],
).enableRLS();

/**
 * Weekly mixed exam: one paper per student per week (week starts Monday in the student's time
 * zone). The questions are fixed when the paper starts; answers are saved as they are given.
 */
export const weeklyExams = pgTable(
  "weekly_exams",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    weekStart: date("week_start").notNull(),
    questionIds: uuid("question_ids").array().notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    correct: smallint("correct"),
    total: smallint("total"),
    score: real("score"),
    /** Per topic: [{ topic, correct, total }] */
    breakdown: jsonb("breakdown").$type<{ topic: string; correct: number; total: number }[]>(),
  },
  (t) => [uniqueIndex("weekly_exams_user_week_uq").on(t.userId, t.weekStart), userOwnedPolicy("weekly_exams")],
).enableRLS();

export const weeklyExamAnswers = pgTable(
  "weekly_exam_answers",
  {
    examId: uuid("exam_id")
      .notNull()
      .references(() => weeklyExams.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    optionId: uuid("option_id")
      .notNull()
      .references(() => questionOptions.id, { onDelete: "cascade" }),
    answeredAt: timestamp("answered_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.examId, t.questionId] }), userOwnedPolicy("weekly_exam_answers")],
).enableRLS();
