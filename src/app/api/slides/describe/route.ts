import { NextResponse } from "next/server";
import { z } from "zod";
import { AiBudgetError, AiUnavailableError } from "@/server/ai/client";
import { getCurrentUser } from "@/server/auth";
import { describeSlideFigures } from "@/server/slides/figures";

/** One slide's pictures → text. Stateless: the browser appends the text to the slide before saving the deck. */
export const maxDuration = 60;

const dataUrl = z
  .string()
  .max(1_200_000)
  .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/);
const body = z.object({
  images: z.array(dataUrl).min(1).max(2),
  slideText: z.string().max(4000).default(""),
  subject: z.string().max(80).default(""),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  try {
    return NextResponse.json(await describeSlideFigures(user.id, parsed.data));
  } catch (err) {
    if (err instanceof AiBudgetError) return NextResponse.json({ error: err.message }, { status: 402 });
    if (err instanceof AiUnavailableError) return NextResponse.json({ error: "The AI service is unavailable right now." }, { status: 503 });
    console.error("figure description failed", err);
    return NextResponse.json({ error: "Couldn't read this slide's pictures." }, { status: 500 });
  }
}
