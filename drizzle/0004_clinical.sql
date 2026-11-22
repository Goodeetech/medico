CREATE TYPE "public"."clinical_action_kind" AS ENUM('message', 'examine', 'investigate', 'submit');--> statement-breakpoint
CREATE TYPE "public"."encounter_mode" AS ENUM('learning', 'exam');--> statement-breakpoint
CREATE TYPE "public"."encounter_status" AS ENUM('active', 'scored', 'abandoned');--> statement-breakpoint
CREATE TABLE "clinical_actions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"encounter_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"seq" integer NOT NULL,
	"kind" "clinical_action_kind" NOT NULL,
	"input" text NOT NULL,
	"output" text NOT NULL,
	"turn_kind" text,
	"revealed_fact_keys" text[] DEFAULT '{}'::text[] NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "clinical_actions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "clinical_encounters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"case_slug" text NOT NULL,
	"case_version" integer NOT NULL,
	"mode" "encounter_mode" DEFAULT 'learning' NOT NULL,
	"time_limit_s" integer,
	"status" "encounter_status" DEFAULT 'active' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	"diagnosis" text,
	"plan" text,
	"score" real,
	"raw_score" real,
	"judge_summary" text
);
--> statement-breakpoint
ALTER TABLE "clinical_encounters" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "encounter_scores" (
	"encounter_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"rubric_item_id" text NOT NULL,
	"awarded" boolean NOT NULL,
	"evidence" text,
	CONSTRAINT "encounter_scores_encounter_id_rubric_item_id_pk" PRIMARY KEY("encounter_id","rubric_item_id")
);
--> statement-breakpoint
ALTER TABLE "encounter_scores" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "clinical_actions" ADD CONSTRAINT "clinical_actions_encounter_id_clinical_encounters_id_fk" FOREIGN KEY ("encounter_id") REFERENCES "public"."clinical_encounters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clinical_actions" ADD CONSTRAINT "clinical_actions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clinical_encounters" ADD CONSTRAINT "clinical_encounters_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "encounter_scores" ADD CONSTRAINT "encounter_scores_encounter_id_clinical_encounters_id_fk" FOREIGN KEY ("encounter_id") REFERENCES "public"."clinical_encounters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "encounter_scores" ADD CONSTRAINT "encounter_scores_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "clinical_actions_encounter_seq_uq" ON "clinical_actions" USING btree ("encounter_id","seq");--> statement-breakpoint
CREATE INDEX "clinical_encounters_user_time_idx" ON "clinical_encounters" USING btree ("user_id","started_at");--> statement-breakpoint
CREATE POLICY "clinical_actions_own_rows" ON "clinical_actions" AS PERMISSIVE FOR ALL TO "authenticated" USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "clinical_encounters_own_rows" ON "clinical_encounters" AS PERMISSIVE FOR ALL TO "authenticated" USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "encounter_scores_own_rows" ON "encounter_scores" AS PERMISSIVE FOR ALL TO "authenticated" USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));