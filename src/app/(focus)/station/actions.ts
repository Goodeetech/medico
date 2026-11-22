"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "@/server/auth";
import { narrate, startAttempt, submitAttempt } from "@/server/repos/osce";

const id = z.uuid();

export async function startStationAction(formData: FormData) {
  const user = await getCurrentUser();
  const slug = z.string().regex(/^[a-z0-9-]+$/).parse(formData.get("slug"));
  const attemptId = await startAttempt(user.id, slug);
  redirect(`/station/${attemptId}`);
}

export async function narrateAction(input: { attemptId: string; text: string }) {
  const user = await getCurrentUser();
  const data = z.object({ attemptId: id, text: z.string().trim().min(1).max(800) }).parse(input);
  return narrate(user.id, data.attemptId, data.text);
}

export async function submitStationAction(input: { attemptId: string; answers: { id: string; answer: string }[] }) {
  const user = await getCurrentUser();
  const data = z
    .object({ attemptId: id, answers: z.array(z.object({ id: z.string().max(40), answer: z.string().max(2000) })).max(10) })
    .parse(input);
  await submitAttempt(user.id, data.attemptId, data.answers);
  return { ok: true };
}
