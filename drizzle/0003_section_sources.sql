CREATE TABLE "lesson_section_sources" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lesson_section_id" uuid NOT NULL,
	"title" text NOT NULL,
	"url" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "lesson_section_sources" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "lesson_sections" ADD COLUMN "checked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "lesson_sections" ADD COLUMN "check_result" text;--> statement-breakpoint
ALTER TABLE "lesson_section_sources" ADD CONSTRAINT "lesson_section_sources_lesson_section_id_lesson_sections_id_fk" FOREIGN KEY ("lesson_section_id") REFERENCES "public"."lesson_sections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lesson_section_sources_section_idx" ON "lesson_section_sources" USING btree ("lesson_section_id");--> statement-breakpoint
CREATE POLICY "lesson_section_sources_read" ON "lesson_section_sources" AS PERMISSIVE FOR SELECT TO "authenticated" USING (true);