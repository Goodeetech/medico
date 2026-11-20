"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/server/auth";
import { addExam, deleteExam, updateProfile, upsertUserPosting } from "@/server/repos/profile";

export type ActionResult = { ok: boolean; message?: string };

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v));
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date.");
const optionalDate = z.union([z.literal("").transform(() => null), isoDate]);

const profileSchema = z.object({
  displayName: optionalText(80),
  institution: optionalText(120),
  dailyGoalMinutes: z.coerce.number().int().min(5, "At least 5 minutes.").max(600),
  aiMonthlyBudgetUsd: z.coerce.number().min(0).max(1000).transform((n) => n.toFixed(2)),
});

export async function saveProfile(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await getCurrentUser();
  const parsed = profileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message };
  await updateProfile(user.id, parsed.data);
  revalidatePath("/", "layout");
  return { ok: true, message: "Saved." };
}

const postingSchema = z
  .object({
    postingId: z.uuid(),
    status: z.enum(["", "completed", "current", "upcoming"]).transform((v) => (v === "" ? null : v)),
    startDate: optionalDate,
    endDate: optionalDate,
  })
  .refine((v) => !v.startDate || !v.endDate || v.startDate <= v.endDate, {
    message: "End date must be after the start date.",
  });

export async function savePosting(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await getCurrentUser();
  const parsed = postingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message };
  const { postingId, ...values } = parsed.data;
  await upsertUserPosting(user.id, postingId, values);
  revalidatePath("/", "layout");
  return { ok: true, message: "Saved." };
}

const examSchema = z.object({
  title: z.string().trim().min(2, "Give the exam a name.").max(120),
  kind: z.enum(["posting_end", "final_mb", "osce", "mock", "other"]),
  examDate: isoDate,
  subjectId: z.union([z.literal("").transform(() => null), z.uuid()]),
});

export async function createExam(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await getCurrentUser();
  const parsed = examSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message };
  await addExam(user.id, parsed.data);
  revalidatePath("/", "layout");
  return { ok: true, message: "Exam added." };
}

export async function removeExam(formData: FormData) {
  const user = await getCurrentUser();
  const id = z.uuid().safeParse(formData.get("examId"));
  if (!id.success) return;
  await deleteExam(user.id, id.data);
  revalidatePath("/", "layout");
}
