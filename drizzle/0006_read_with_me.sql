CREATE TYPE "public"."deck_part_status" AS ENUM('pending', 'generating', 'ready', 'failed');--> statement-breakpoint
CREATE TABLE "deck_parts" (
	"deck_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"part_no" smallint NOT NULL,
	"slide_from" smallint NOT NULL,
	"slide_to" smallint NOT NULL,
	"status" "deck_part_status" DEFAULT 'pending' NOT NULL,
	"title" text,
	"lesson_id" uuid,
	"concerns" jsonb,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "deck_parts_deck_id_part_no_pk" PRIMARY KEY("deck_id","part_no")
);
--> statement-breakpoint
ALTER TABLE "deck_parts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "slide_decks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"title" text NOT NULL,
	"file_name" text NOT NULL,
	"subject_id" uuid NOT NULL,
	"slide_count" smallint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "slide_decks" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "slide_pages" (
	"deck_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"n" smallint NOT NULL,
	"text" text NOT NULL,
	CONSTRAINT "slide_pages_deck_id_n_pk" PRIMARY KEY("deck_id","n")
);
--> statement-breakpoint
ALTER TABLE "slide_pages" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP INDEX "lessons_topic_version_owner_uq";--> statement-breakpoint
ALTER TABLE "flashcards" ADD COLUMN "lesson_id" uuid;--> statement-breakpoint
ALTER TABLE "lesson_sections" ADD COLUMN "slide_from" smallint;--> statement-breakpoint
ALTER TABLE "lesson_sections" ADD COLUMN "slide_to" smallint;--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN "lesson_id" uuid;--> statement-breakpoint
ALTER TABLE "deck_parts" ADD CONSTRAINT "deck_parts_deck_id_slide_decks_id_fk" FOREIGN KEY ("deck_id") REFERENCES "public"."slide_decks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deck_parts" ADD CONSTRAINT "deck_parts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deck_parts" ADD CONSTRAINT "deck_parts_lesson_id_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lessons"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "slide_decks" ADD CONSTRAINT "slide_decks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "slide_decks" ADD CONSTRAINT "slide_decks_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "slide_pages" ADD CONSTRAINT "slide_pages_deck_id_slide_decks_id_fk" FOREIGN KEY ("deck_id") REFERENCES "public"."slide_decks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "slide_pages" ADD CONSTRAINT "slide_pages_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "slide_decks_user_time_idx" ON "slide_decks" USING btree ("user_id","created_at");--> statement-breakpoint
ALTER TABLE "flashcards" ADD CONSTRAINT "flashcards_lesson_id_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lessons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_lesson_id_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lessons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "flashcards_lesson_idx" ON "flashcards" USING btree ("lesson_id");--> statement-breakpoint
CREATE UNIQUE INDEX "lessons_topic_version_catalogue_uq" ON "lessons" USING btree ("topic_id","version") WHERE "lessons"."owner_id" is null;--> statement-breakpoint
CREATE INDEX "lessons_owner_idx" ON "lessons" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "questions_lesson_idx" ON "questions" USING btree ("lesson_id");--> statement-breakpoint
CREATE POLICY "deck_parts_own_rows" ON "deck_parts" AS PERMISSIVE FOR ALL TO "authenticated" USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "slide_decks_own_rows" ON "slide_decks" AS PERMISSIVE FOR ALL TO "authenticated" USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "slide_pages_own_rows" ON "slide_pages" AS PERMISSIVE FOR ALL TO "authenticated" USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));--> statement-breakpoint
-- Backfill: link existing catalogue questions and flashcards to their lesson.
UPDATE "questions" q SET "lesson_id" = s."lesson_id" FROM "lesson_sections" s WHERE q."lesson_section_id" = s."id" AND q."lesson_id" IS NULL;--> statement-breakpoint
UPDATE "questions" q SET "lesson_id" = l."id" FROM "lessons" l WHERE q."lesson_id" IS NULL AND q."lesson_section_id" IS NULL AND q."owner_id" IS NULL AND l."topic_id" = q."topic_id" AND l."owner_id" IS NULL;--> statement-breakpoint
UPDATE "flashcards" f SET "lesson_id" = l."id" FROM "lessons" l WHERE f."lesson_id" IS NULL AND f."owner_id" IS NULL AND l."topic_id" = f."topic_id" AND l."owner_id" IS NULL;
