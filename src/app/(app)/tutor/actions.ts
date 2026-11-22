"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AiBudgetError, AiUnavailableError } from "@/server/ai/client";
import { getCurrentUser } from "@/server/auth";
import { latestSectionThread } from "@/server/repos/tutor";
import { submitTeachBack, type TeachBackResult } from "@/server/tutor/teach-back";

/** The student's latest tutor conversation for a lesson section (to continue it). */
export async function sectionThreadAction(sectionId: string) {
  const user = await getCurrentUser();
  return latestSectionThread(user.id, z.uuid().parse(sectionId));
}

const teachBackSchema = z.object({ lessonId: z.uuid(), title: z.string().min(1).max(200), answer: z.string().max(6000) });

export async function submitTeachBackAction(input: z.input<typeof teachBackSchema>): Promise<TeachBackResult | { tooShort: true } | { error: string }> {
  const user = await getCurrentUser();
  const data = teachBackSchema.parse(input);
  try {
    const res = await submitTeachBack(user.id, data.lessonId, data.title, data.answer);
    revalidatePath("/", "layout");
    return res;
  } catch (err) {
    if (err instanceof AiBudgetError) return { error: err.message };
    if (err instanceof AiUnavailableError) return { error: "The AI service is unavailable right now." };
    throw err;
  }
}
