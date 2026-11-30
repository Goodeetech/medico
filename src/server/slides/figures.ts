import "server-only";
import { z } from "zod";
import { generateStructured } from "@/server/ai/client";
import { MODELS } from "@/server/ai/models";

/**
 * Read the pictures on one lecture slide (diagrams, tables, charts, flowcharts, or a scanned
 * slide) and turn them into text the lesson writer and the student can use. Measured at about
 * 0.3¢ and ~8 s per image with low reasoning effort.
 */

const SYSTEM = `You read the pictures on a medical lecture slide for a final-year MBBS student who cannot see them.

- Transcribe every label, number, heading, arrow step and table cell exactly as written. Never invent or "correct" values.
- Then say in one or two sentences what the figure shows (the relationship, flow or comparison), using the slide's own terms.
- If the image is a scanned slide (mostly text), transcribe the text faithfully, keeping bullet structure.
- Write plain lines only: no markdown tables, no headings, no bold. Write a table row as "Test +: Disease + = 90; Disease − = 40".
- At most 170 words.
- If the picture carries no teaching content (logo, decorative photo, clip art, a photo of the lecturer), set decorative = true and leave description empty.`;

const JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["decorative", "description"],
  properties: { decorative: { type: "boolean" }, description: { type: "string" } },
};
const output = z.object({ decorative: z.boolean(), description: z.string().max(2500) });

export async function describeSlideFigures(userId: string, input: { images: string[]; slideText: string; subject: string }) {
  const out = await generateStructured({
    userId,
    feature: "slide_figure",
    model: MODELS.reasoning,
    reasoningEffort: "low",
    name: "slide_figure",
    jsonSchema: JSON_SCHEMA,
    schema: output,
    timeoutMs: 60_000,
    messages: [
      { role: "system", content: SYSTEM },
      {
        role: "user",
        content: [
          { type: "text", text: `Course: ${input.subject}\nText already extracted from this slide (don't repeat it unless it is part of the figure):\n${input.slideText || "(none)"}` },
          ...input.images.map((url) => ({ type: "image_url" as const, image_url: { url, detail: "auto" as const } })),
        ],
      },
    ],
  });
  return { decorative: out.decorative || !out.description.trim(), description: out.description.trim() };
}
