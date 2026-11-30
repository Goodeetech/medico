"use server";

import { after } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/server/auth";
import { createDeck, DECK_LIMITS } from "@/server/repos/slides";
import { prewriteDeckPart } from "@/server/slides/generator";

const schema = z.object({
  title: z.string().trim().min(1).max(120),
  fileName: z.string().trim().min(1).max(200),
  subjectSlug: z.string().regex(/^[a-z0-9-]+$/).max(80),
  slides: z.array(z.string().max(DECK_LIMITS.maxCharsPerSlide * 2)).min(1).max(DECK_LIMITS.maxSlides),
});

export async function createDeckAction(input: z.input<typeof schema>): Promise<{ id: string } | { error: string }> {
  const user = await getCurrentUser();
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: "That file couldn't be saved. Try a smaller deck (up to 250 slides)." };
  if (parsed.data.slides.join("").length > DECK_LIMITS.maxTotalChars) return { error: "This deck has too much text to save at once. Split it into two files." };
  try {
    const id = await createDeck(user.id, parsed.data);
    // Start writing lesson 1 now, while the student is still on the deck page. They are likely to open
    // it within a minute, so use the fast (parallel) writer.
    after(() => prewriteDeckPart(user.id, id, 1, { fast: true }));
    return { id };
  } catch (err) {
    if (err instanceof Error && err.message === "No readable text")
      return { error: "No text could be read from this file. If the slides are scanned images, export them from PowerPoint as PDF instead." };
    throw err;
  }
}
