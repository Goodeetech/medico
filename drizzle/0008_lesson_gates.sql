ALTER TYPE "public"."attempt_context" ADD VALUE 'delayed_check';--> statement-breakpoint
CREATE TABLE "lesson_gates" (
	"user_id" uuid NOT NULL,
	"lesson_id" uuid NOT NULL,
	"pending_since" timestamp with time zone DEFAULT now() NOT NULL,
	"check_due_at" timestamp with time zone NOT NULL,
	"check_attempts" smallint DEFAULT 0 NOT NULL,
	"learned_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lesson_gates_user_id_lesson_id_pk" PRIMARY KEY("user_id","lesson_id")
);
--> statement-breakpoint
ALTER TABLE "lesson_gates" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "lesson_gates" ADD CONSTRAINT "lesson_gates_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_gates" ADD CONSTRAINT "lesson_gates_lesson_id_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lessons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lesson_gates_user_due_idx" ON "lesson_gates" USING btree ("user_id","check_due_at");--> statement-breakpoint
CREATE POLICY "lesson_gates_own_rows" ON "lesson_gates" AS PERMISSIVE FOR ALL TO "authenticated" USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));