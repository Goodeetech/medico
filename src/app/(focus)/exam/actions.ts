"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "@/server/auth";
import { saveExamAnswer, startWeeklyExam, submitWeeklyExam } from "@/server/repos/weekly-exam";

export async function startWeeklyExamAction() {
  const user = await getCurrentUser();
  const res = await startWeeklyExam(user.id);
  if (typeof res !== "string") redirect("/exam");
  redirect(`/exam/${res}`);
}

const answerSchema = z.object({ examId: z.uuid(), questionId: z.uuid(), optionId: z.uuid() });

export async function saveExamAnswerAction(input: z.input<typeof answerSchema>): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await getCurrentUser();
  const d = answerSchema.parse(input);
  try {
    await saveExamAnswer(user.id, d.examId, d.questionId, d.optionId);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Not saved" };
  }
}

export async function submitWeeklyExamAction(input: { examId: string }) {
  const user = await getCurrentUser();
  const examId = z.uuid().parse(input.examId);
  const res = await submitWeeklyExam(user.id, examId);
  revalidatePath("/", "layout");
  return res;
}
