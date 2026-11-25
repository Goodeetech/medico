"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/server/auth";
import { submitDelayedCheck } from "@/server/repos/lesson-gates";

const schema = z.object({
  lessonId: z.uuid(),
  answers: z.array(z.object({ questionId: z.uuid(), optionId: z.uuid(), responseMs: z.number().int().min(0).max(3_600_000).optional() })).min(1).max(8),
});

export async function submitDelayedCheckAction(input: z.input<typeof schema>) {
  const user = await getCurrentUser();
  const data = schema.parse(input);
  const result = await submitDelayedCheck(user.id, data.lessonId, data.answers);
  revalidatePath("/", "layout");
  return result;
}
