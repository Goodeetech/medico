import "server-only";
import { z } from "zod";
import { generateStructured } from "@/server/ai/client";
import { MODELS } from "@/server/ai/models";
import type { TurnKind } from "./engine";
import type { CaseFact, ClinicalCase, RubricItem } from "./types";

const TURNS = ["introduction", "consent", "open_question", "specific_question", "empathy", "closing", "off_topic"] as const;

/**
 * 1) Question mapper: which case topics does the student's message legitimately ask about?
 * Sees only neutral labels (never the patient's answers or the diagnosis). fact_keys is an enum
 * of this case's keys, so the model cannot invent one.
 */
export async function mapQuestion(userId: string, c: ClinicalCase, message: string, lastPatientLine: string | null) {
  const keys = c.facts.map((f) => f.key);
  return generateStructured({
    userId,
    feature: "clinical_mapper",
    model: MODELS.fast,
    name: "turn",
    jsonSchema: {
      type: "object",
      additionalProperties: false,
      required: ["turns", "fact_keys"],
      properties: {
        turns: { type: "array", items: { type: "string", enum: [...TURNS] } },
        fact_keys: { type: "array", items: { type: "string", enum: keys } },
      },
    },
    schema: z.object({ turns: z.array(z.enum(TURNS)).min(1), fact_keys: z.array(z.string()) }),
    timeoutMs: 30_000,
    messages: [
      {
        role: "system",
        content: `You classify what a medical student says to a simulated patient.
turns: EVERY type that applies (a message can be several, e.g. introduction + consent + open_question): introduction (greeting / says who they are) · consent (asks permission) · open_question (broad, e.g. "tell me more", "what brought you in") · specific_question (asks about particular symptoms/history) · empathy · closing (summarises/ends/explains plan) · off_topic.
fact_keys: ONLY the topics below that the message actually asks about. If the student asks several things, include each. If it asks nothing from the list, return [].
${c.facts.map((f) => `- ${f.key}: ${f.label}`).join("\n")}`,
      },
      ...(lastPatientLine ? [{ role: "assistant" as const, content: `(patient's last answer) ${lastPatientLine}` }] : []),
      { role: "user", content: message },
    ],
  }) as Promise<{ turns: TurnKind[]; fact_keys: string[] }>;
}

/**
 * 2) Patient voice: phrases ONLY the facts released this turn, in character.
 * It never receives the diagnosis, the answers or unreleased facts, so it cannot leak them.
 */
export async function patientReply(
  userId: string,
  c: ClinicalCase,
  message: string,
  turn: TurnKind,
  allowed: CaseFact[],
  history: { role: "student" | "patient"; text: string }[],
) {
  const p = c.patient;
  const out = await generateStructured({
    userId,
    feature: "clinical_patient",
    model: MODELS.fast,
    name: "reply",
    jsonSchema: { type: "object", additionalProperties: false, required: ["reply"], properties: { reply: { type: "string" } } },
    schema: z.object({ reply: z.string().min(1) }),
    timeoutMs: 30_000,
    messages: [
      {
        role: "system",
        content: `You are role-playing a FICTIONAL patient for a medical student's clerking practice.
Patient: ${p.name}, ${p.age}-year-old ${p.sex}, ${p.occupation}. ${p.persona}
Setting: ${c.setting}.

Rules:
- Answer in 1–3 short sentences, as this patient would (plain words, no medical jargon, no diagnosis).
- You may ONLY state the facts listed under "What you can say now". Use them faithfully; you may paraphrase lightly.
- If asked about anything not listed, say you're not sure or haven't noticed it. Never invent symptoms, history or test results.
- Greetings, introductions and consent: respond naturally and agree to be examined/questioned.
- If the student explains a diagnosis or plan, react as a worried patient would; you may ask a simple question.

What you can say now:
${allowed.length ? allowed.map((f) => `- ${f.wording}`).join("\n") : "- (nothing specific: respond conversationally)"}

Turn type: ${turn}`,
      },
      ...history.slice(-8).map((h) => ({ role: h.role === "student" ? ("user" as const) : ("assistant" as const), content: h.text })),
      { role: "user", content: message },
    ],
  });
  return out.reply;
}

/**
 * 3) Examiner: judges the "judged" rubric items once, at the end. Every award must quote the
 * student's own words; the caller rejects quotes that don't appear in the transcript.
 */
export async function judgeEncounter(
  userId: string,
  c: ClinicalCase,
  items: RubricItem[],
  studentText: string,
  diagnosis: string,
  plan: string,
) {
  const ids = items.map((i) => i.id);
  return generateStructured({
    userId,
    feature: "clinical_judge",
    model: MODELS.reasoning,
    name: "judgement",
    jsonSchema: {
      type: "object",
      additionalProperties: false,
      required: ["items", "summary", "went_well", "improve"],
      properties: {
        items: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["id", "awarded", "evidence", "comment"],
            properties: { id: { type: "string", enum: ids }, awarded: { type: "boolean" }, evidence: { type: "string" }, comment: { type: "string" } },
          },
        },
        summary: { type: "string" },
        went_well: { type: "array", items: { type: "string" } },
        improve: { type: "array", items: { type: "string" } },
      },
    },
    schema: z.object({
      items: z.array(z.object({ id: z.string(), awarded: z.boolean(), evidence: z.string(), comment: z.string() })),
      summary: z.string(),
      went_well: z.array(z.string()),
      improve: z.array(z.string()),
    }),
    timeoutMs: 120_000,
    messages: [
      {
        role: "system",
        content: `You are a fair, strict clinical examiner marking a final-year medical student's clerking of a FICTIONAL simulated patient.
Case answer key (for marking only): diagnosis = ${c.answers.diagnosis}. Key differentials: ${c.answers.differentials.join("; ")}. Critical actions: ${c.answers.criticalActions.join("; ")}.
For EACH criterion: award true only if the student's own words clearly meet it. "evidence" must be an EXACT quote (copied verbatim, 3–25 words) from the student's text below that proves it; if not awarded, evidence = "".
Doses are never required. Do not reward things the student did not say.
Also give: "summary" (2 sentences, direct, encouraging), "went_well" (2–4 short points), "improve" (2–4 short, specific points).`,
      },
      {
        role: "user",
        content: `CRITERIA:\n${items.map((i) => `- ${i.id}: ${(i.match as { criterion: string }).criterion}`).join("\n")}

STUDENT'S CONVERSATION WITH THE PATIENT (student lines only):
${studentText || "(none)"}

STUDENT'S DIAGNOSIS:
${diagnosis || "(none)"}

STUDENT'S MANAGEMENT PLAN:
${plan || "(none)"}`,
      },
    ],
  });
}
