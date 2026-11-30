import { NextResponse } from "next/server";
import { z } from "zod";
import { AiBudgetError, AiUnavailableError } from "@/server/ai/client";
import { getCurrentUser } from "@/server/auth";
import { generateDeckPart } from "@/server/slides/generator";

/** Writing a part's lesson takes about a minute; allow up to 5. */
export const maxDuration = 300;

const params = z.object({ id: z.uuid(), part: z.coerce.number().int().min(1).max(100) });

/** POST: write the lesson for one part of a deck (no-op if it's already written or being written). */
export async function POST(_request: Request, ctx: RouteContext<"/api/decks/[id]/parts/[part]">) {
  const user = await getCurrentUser();
  const parsed = params.safeParse(await ctx.params);
  if (!parsed.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  try {
    // The student tapped and is waiting: fast (parallel) writer.
    return NextResponse.json(await generateDeckPart(user.id, parsed.data.id, parsed.data.part, { fast: true }));
  } catch (err) {
    if (err instanceof AiBudgetError) return NextResponse.json({ error: err.message }, { status: 402 });
    if (err instanceof AiUnavailableError) return NextResponse.json({ error: "The AI service is unavailable right now." }, { status: 503 });
    if (err instanceof Error && err.message === "Unknown part") return NextResponse.json({ error: "Not found" }, { status: 404 });
    console.error("slide lesson generation failed", err);
    return NextResponse.json({ error: "Couldn't write this lesson. Please try again." }, { status: 500 });
  }
}
