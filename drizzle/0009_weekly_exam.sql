ALTER TYPE "public"."attempt_context" ADD VALUE 'weekly_exam';--> statement-breakpoint
CREATE TABLE "weekly_exam_answers" (
	"exam_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"option_id" uuid NOT NULL,
	"answered_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "weekly_exam_answers_exam_id_question_id_pk" PRIMARY KEY("exam_id","question_id")
);
--> statement-breakpoint
ALTER TABLE "weekly_exam_answers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "weekly_exams" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"week_start" date NOT NULL,
	"question_ids" uuid[] NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"submitted_at" timestamp with time zone,
	"correct" smallint,
	"total" smallint,
	"score" real,
	"breakdown" jsonb
);
--> statement-breakpoint
ALTER TABLE "weekly_exams" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "weekly_exam_answers" ADD CONSTRAINT "weekly_exam_answers_exam_id_weekly_exams_id_fk" FOREIGN KEY ("exam_id") REFERENCES "public"."weekly_exams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weekly_exam_answers" ADD CONSTRAINT "weekly_exam_answers_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weekly_exam_answers" ADD CONSTRAINT "weekly_exam_answers_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weekly_exam_answers" ADD CONSTRAINT "weekly_exam_answers_option_id_question_options_id_fk" FOREIGN KEY ("option_id") REFERENCES "public"."question_options"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weekly_exams" ADD CONSTRAINT "weekly_exams_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "weekly_exams_user_week_uq" ON "weekly_exams" USING btree ("user_id","week_start");--> statement-breakpoint
CREATE POLICY "weekly_exam_answers_own_rows" ON "weekly_exam_answers" AS PERMISSIVE FOR ALL TO "authenticated" USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "weekly_exams_own_rows" ON "weekly_exams" AS PERMISSIVE FOR ALL TO "authenticated" USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));