"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "@/server/auth";
import { saveExamAnswers, startWeeklyExam, submitWeeklyExam } from "@/server/repos/weekly-exam";

export async function startWeeklyExamAction() {
  const user = await getCurrentUser();
  const res = await startWeeklyExam(user.id);
  if (typeof res !== "string") redirect("/exam");
  redirect(`/exam/${res}`);
}

const submitSchema = z.object({ examId: z.uuid(), answers: z.record(z.uuid(), z.uuid()).default({}) });

export async function submitWeeklyExamAction(input: z.input<typeof submitSchema>) {
  const user = await getCurrentUser();
  const { examId, answers } = submitSchema.parse(input);
  await saveExamAnswers(user.id, examId, answers);
  const res = await submitWeeklyExam(user.id, examId);
  revalidatePath("/", "layout");
  return res;
}
