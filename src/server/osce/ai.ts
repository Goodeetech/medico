import "server-only";
import { z } from "zod";
import { generateStructured } from "@/server/ai/client";
import { MODELS } from "@/server/ai/models";
import type { OsceStation } from "./types";

/**
 * Which checklist steps does the candidate's narration describe performing, in the order described?
 * Sees only neutral step labels; returns keys from an enum, so nothing can be invented.
 */
export async function recogniseSteps(userId: string, st: OsceStation, narration: string): Promise<string[]> {
  const keys = st.steps.map((x) => x.key);
  const out = await generateStructured({
    userId,
    feature: "osce_steps",
    model: MODELS.fast,
    name: "steps",
    jsonSchema: {
      type: "object",
      additionalProperties: false,
      required: ["steps"],
      properties: { steps: { type: "array", items: { type: "string", enum: keys } } },
    },
    schema: z.object({ steps: z.array(z.string()) }),
    timeoutMs: 30_000,
    messages: [
      {
        role: "system",
        content: `A medical student in an OSCE station (${st.title}) narrates what they are doing. Return the checklist steps they clearly describe PERFORMING (or saying they would perform), in the order they describe them. Only include a step if the narration genuinely covers it. Steps:
${st.steps.map((x) => `- ${x.key}: ${x.label}`).join("\n")}`,
      },
      { role: "user", content: narration },
    ],
  });
  return out.steps.filter((k, i, arr) => keys.includes(k) && arr.indexOf(k) === i);
}

/** Examiner: marks the closing questions (verbatim-quote evidence) and gives a global rating 1–5. */
export async function examinerMarks(
  userId: string,
  st: OsceStation,
  performedSummary: string,
  answers: { id: string; question: string; answer: string }[],
) {
  const ids = st.examinerQuestions.map((q) => q.id);
  return generateStructured({
    userId,
    feature: "osce_examiner",
    model: MODELS.reasoning,
    name: "osce_marks",
    jsonSchema: {
      type: "object",
      additionalProperties: false,
      required: ["questions", "global_rating", "comment", "went_well", "improve"],
      properties: {
        questions: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["id", "awarded", "evidence"],
            properties: { id: { type: "string", enum: ids }, awarded: { type: "boolean" }, evidence: { type: "string" } },
          },
        },
        global_rating: { type: "integer", enum: [1, 2, 3, 4, 5] },
        comment: { type: "string" },
        went_well: { type: "array", items: { type: "string" } },
        improve: { type: "array", items: { type: "string" } },
      },
    },
    schema: z.object({
      questions: z.array(z.object({ id: z.string(), awarded: z.boolean(), evidence: z.string() })),
      global_rating: z.number().int().min(1).max(5),
      comment: z.string(),
      went_well: z.array(z.string()),
      improve: z.array(z.string()),
    }),
    timeoutMs: 120_000,
    messages: [
      {
        role: "system",
        content: `You are a fair OSCE examiner for final-year medical students. Station: ${st.title}.
Answer key: ${st.answerKey}
Mark each examiner question like a fair Final MB examiner: awarded=true when the answer contains the ESSENTIAL points of the criterion (the items marked "Key", the core diagnosis, the core tests or principles). Examples in brackets, items introduced by "may add"/"Optional", extra detail and the expected direction of results are NOT required unless the criterion says "must". Do not award vague, incomplete-at-the-core or wrong answers. "evidence" must be an EXACT quote (3–25 words) from that answer, or "" if not awarded. Doses are never required.
global_rating (1 clear fail · 2 borderline fail · 3 borderline pass · 4 clear pass · 5 excellent) reflects the whole performance: systematic technique and order, completeness, findings and conclusions.
comment: 2 sentences of direct, encouraging examiner feedback. went_well and improve: 2–4 short specific points each.`,
      },
      {
        role: "user",
        content: `WHAT THE CANDIDATE DID (checklist, in their order):
${performedSummary}

EXAMINER QUESTIONS AND CANDIDATE ANSWERS:
${answers.map((a) => `- ${a.id}: ${a.question}\n  Criterion: ${st.examinerQuestions.find((q) => q.id === a.id)?.criterion}\n  Answer: ${a.answer || "(no answer)"}`).join("\n")}`,
      },
    ],
  });
}
