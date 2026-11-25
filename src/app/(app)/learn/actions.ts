"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/server/auth";
import { answerReview, finishRound, submitCheckpoint } from "@/server/repos/learning";
import { bookDelayedCheckIfReady } from "@/server/repos/lesson-gates";

const uuid = z.uuid();
const ms = z.number().int().min(0).max(3_600_000).optional();

const checkpointSchema = z.object({
  topicId: uuid,
  sectionId: uuid,
  answers: z.array(z.object({ questionId: uuid, optionId: uuid, responseMs: ms })).min(1).max(10),
});

export async function submitCheckpointAction(input: z.input<typeof checkpointSchema>) {
  const user = await getCurrentUser();
  const data = checkpointSchema.parse(input);
  const result = await submitCheckpoint(user.id, data.topicId, data.sectionId, data.answers);
  // If the explain-back was already passed, finishing the last section books the 24-hour check.
  const gate = result.status === "passed" ? await bookDelayedCheckIfReady(user.id, result.lessonId) : null;
  revalidatePath("/", "layout");
  return { ...result, gate };
}

const reviewSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("question"), reviewItemId: uuid, optionId: uuid, confidence: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(), responseMs: ms, combo: z.number().int().min(0).max(1000) }),
  z.object({ kind: z.literal("flashcard"), reviewItemId: uuid, grade: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]), responseMs: ms, combo: z.number().int().min(0).max(1000) }),
]);

export async function answerReviewAction(input: z.input<typeof reviewSchema>) {
  const user = await getCurrentUser();
  return answerReview(user.id, reviewSchema.parse(input));
}

const finishSchema = z.object({ correct: z.number().int().min(0).max(500), total: z.number().int().min(1).max(500) });

export async function finishRoundAction(input: z.input<typeof finishSchema>) {
  const user = await getCurrentUser();
  const { correct, total } = finishSchema.parse(input);
  const result = await finishRound(user.id, Math.min(correct, total), total);
  revalidatePath("/", "layout");
  return result;
}
