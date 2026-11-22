CREATE TABLE "osce_actions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attempt_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"seq" integer NOT NULL,
	"kind" text NOT NULL,
	"input" text NOT NULL,
	"output" text NOT NULL,
	"step_keys" text[] DEFAULT '{}'::text[] NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "osce_actions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "osce_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"station_slug" text NOT NULL,
	"station_version" integer NOT NULL,
	"status" "encounter_status" DEFAULT 'active' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	"score" real,
	"raw_score" real,
	"sequence_score" real,
	"global_rating" smallint,
	"examiner_comment" text
);
--> statement-breakpoint
ALTER TABLE "osce_attempts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "osce_scores" (
	"attempt_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"item_id" text NOT NULL,
	"awarded" boolean NOT NULL,
	"evidence" text,
	CONSTRAINT "osce_scores_attempt_id_item_id_pk" PRIMARY KEY("attempt_id","item_id")
);
--> statement-breakpoint
ALTER TABLE "osce_scores" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "osce_actions" ADD CONSTRAINT "osce_actions_attempt_id_osce_attempts_id_fk" FOREIGN KEY ("attempt_id") REFERENCES "public"."osce_attempts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "osce_actions" ADD CONSTRAINT "osce_actions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "osce_attempts" ADD CONSTRAINT "osce_attempts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "osce_scores" ADD CONSTRAINT "osce_scores_attempt_id_osce_attempts_id_fk" FOREIGN KEY ("attempt_id") REFERENCES "public"."osce_attempts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "osce_scores" ADD CONSTRAINT "osce_scores_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "osce_actions_attempt_seq_uq" ON "osce_actions" USING btree ("attempt_id","seq");--> statement-breakpoint
CREATE INDEX "osce_attempts_user_time_idx" ON "osce_attempts" USING btree ("user_id","started_at");--> statement-breakpoint
CREATE POLICY "osce_actions_own_rows" ON "osce_actions" AS PERMISSIVE FOR ALL TO "authenticated" USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "osce_attempts_own_rows" ON "osce_attempts" AS PERMISSIVE FOR ALL TO "authenticated" USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "osce_scores_own_rows" ON "osce_scores" AS PERMISSIVE FOR ALL TO "authenticated" USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));