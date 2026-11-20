/**
 * End-to-end check of the learning loop against the real database, as a throwaway user.
 * Run: npx tsx --conditions=react-server tests/integration/learning-loop.int.mts
 * Creates a temporary auth user, exercises lesson → checkpoint → FSRS → review → XP/streak,
 * asserts each step, then deletes the user (all their rows cascade).
 */
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { config } from "dotenv";

config({ path: ".env.local" });

const { db } = await import("../../src/server/db/client");
const { sql } = await import("drizzle-orm");
const repo = await import("../../src/server/repos/learning");

const userId = randomUUID();
const step = (name: string) => console.log(`✓ ${name}`);

try {
  await db.execute(sql`insert into auth.users (id, email, aud, role, created_at, updated_at)
    values (${userId}, ${`loop-test-${userId.slice(0, 8)}@example.invalid`}, 'authenticated', 'authenticated', now(), now())`);

  const lesson = await repo.getLessonPlayer(userId, "screening");
  assert(lesson?.lesson, "screening lesson exists");
  assert.equal(lesson.sections[0].status, "open");
  assert.equal(lesson.sections[1].status, "locked");
  step(`lesson loads: ${lesson.sections.length} parts, part 1 open, part 2 locked`);

  // Part 1: answer every checkpoint question correctly → passes and unlocks part 2.
  const s0 = lesson.sections[0];
  const correct = (q: (typeof s0.checkpoint)[number]) => ({ questionId: q.id, optionId: q.options.find((o) => o.isCorrect)!.id, responseMs: 4000 });
  const pass = await repo.submitCheckpoint(userId, lesson.topic.id, s0.id, s0.checkpoint.map(correct));
  assert.equal(pass.status, "passed");
  assert(pass.xp > 0);
  step(`checkpoint passed, +${pass.xp} XP`);

  const after = await repo.getLessonPlayer(userId, "screening");
  assert.equal(after!.sections[0].status, "passed");
  assert.equal(after!.sections[1].status, "open");
  step("part 2 unlocked");

  // Part 2: a wrong answer fails; three failed cycles → stuck. No XP is taken away.
  const s1 = after!.sections[1];
  const wrong = s1.checkpoint.map((q) => ({ questionId: q.id, optionId: q.options.find((o) => !o.isCorrect)!.id }));
  let r = await repo.submitCheckpoint(userId, lesson.topic.id, s1.id, wrong);
  assert.equal(r.status, "open");
  r = await repo.submitCheckpoint(userId, lesson.topic.id, s1.id, wrong);
  r = await repo.submitCheckpoint(userId, lesson.topic.id, s1.id, wrong);
  assert.equal(r.status, "stuck");
  assert.equal(r.xp, 0);
  step("failed checks never cost XP; 3 failed cycles → stuck");

  // FSRS: missed questions come back after the 1-minute relearning step; correct ones after the 10-minute step.
  assert.equal((await repo.getDueItems(userId, 50)).length, 0, "nothing due the instant it was answered");
  const soon = await repo.getDueItems(userId, 50, new Date(Date.now() + 2 * 60_000));
  assert.equal(soon.filter((d) => d.kind === "question").length, s1.checkpoint.length, "missed questions due within minutes");
  const later = new Date(Date.now() + 11 * 60_000);
  const due = await repo.getDueItems(userId, 50, later);
  assert(due.length >= s0.checkpoint.length, "passed questions due after learning step");
  assert(due.some((d) => d.kind === "flashcard"), "flashcards enrolled after a passed part");
  step(`missed questions due in ~1 min; ${due.length} items due after 11 min (incl. flashcards)`);

  // Review: answer one due question correctly → rescheduled into the future, logged.
  const q = soon.find((d) => d.kind === "question");
  assert(q && q.kind === "question");
  const answer = await repo.answerReview(userId, {
    kind: "question",
    reviewItemId: q.reviewItemId,
    optionId: q.question.options.find((o) => o.isCorrect)!.id,
    confidence: 2,
    responseMs: 5000,
    combo: 0,
  });
  assert.equal(answer.correct, true);
  assert(new Date(answer.nextDue) > new Date(), "rescheduled into the future");
  const logs = await db.execute(sql`select count(*)::int n from review_logs where user_id = ${userId}`);
  step(`review answered → next due ${answer.nextDue}; ${(logs as unknown as { n: number }[])[0].n} review logs (append-only)`);

  const round = await repo.finishRound(userId, 1, 1);
  const stats = await repo.getLearnerStats(userId);
  assert.equal(stats.streak, 1);
  assert(stats.todayDone);
  assert(stats.totalXp >= pass.xp + round.xp);
  step(`stats: streak ${stats.streak}, ${stats.totalXp} XP (${stats.level.name}), ${stats.dueCount} due now`);

  // Isolation: another user sees none of this.
  const other = await repo.getLearnerStats(randomUUID());
  assert.equal(other.totalXp, 0);
  assert.equal(other.dueCount, 0);
  step("another user sees none of this user's data");

  console.log("\nAll learning-loop checks passed.");
} catch (err) {
  console.error("✗ FAILED:", err);
  process.exitCode = 1;
} finally {
  await db.execute(sql`delete from auth.users where id = ${userId}`);
  const left = await db.execute(sql`select count(*)::int n from review_items where user_id = ${userId}`);
  console.log(`cleanup: test user deleted (${(left as unknown as { n: number }[])[0].n} rows left)`);
  process.exit();
}
