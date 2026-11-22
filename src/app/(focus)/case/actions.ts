"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { EXAM_SYSTEMS } from "@/server/clinical/types";
import { getCurrentUser } from "@/server/auth";
import { examineSystem, requestInvestigation, sendMessage, startEncounter, submitEncounter } from "@/server/repos/clinical";

const id = z.uuid();

export async function startCaseAction(formData: FormData) {
  const user = await getCurrentUser();
  const slug = z.string().regex(/^[a-z0-9-]+$/).parse(formData.get("slug"));
  const mode = z.enum(["learning", "exam"]).parse(formData.get("mode"));
  const encounterId = await startEncounter(user.id, slug, mode);
  redirect(`/case/${encounterId}`);
}

export async function sendMessageAction(input: { encounterId: string; text: string }) {
  const user = await getCurrentUser();
  const data = z.object({ encounterId: id, text: z.string().trim().min(1).max(600) }).parse(input);
  return sendMessage(user.id, data.encounterId, data.text);
}

export async function examineAction(input: { encounterId: string; system: string }) {
  const user = await getCurrentUser();
  const data = z.object({ encounterId: id, system: z.enum(EXAM_SYSTEMS) }).parse(input);
  return examineSystem(user.id, data.encounterId, data.system);
}

export async function investigateAction(input: { encounterId: string; code: string }) {
  const user = await getCurrentUser();
  const data = z.object({ encounterId: id, code: z.string().regex(/^[a-z0-9_]+$/).max(40) }).parse(input);
  return requestInvestigation(user.id, data.encounterId, data.code);
}

export async function submitCaseAction(input: { encounterId: string; diagnosis: string; plan: string }) {
  const user = await getCurrentUser();
  const data = z
    .object({ encounterId: id, diagnosis: z.string().trim().max(1500), plan: z.string().trim().max(3000) })
    .parse(input);
  await submitEncounter(user.id, data.encounterId, data.diagnosis, data.plan);
  return { ok: true };
}
