import { NextResponse, type NextRequest } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { AiBudgetError, AiUnavailableError } from "@/server/ai/client";
import { generateLessonForTopic } from "@/server/ai/lesson-generator";
import { getCurrentUser } from "@/server/auth";
import { db } from "@/server/db/client";
import { topics } from "@/server/db/schema";

/** Lesson writing takes ~1 minute; allow up to 5. */
export const maxDuration = 300;

const body = z.object({ topicSlug: z.string().regex(/^[a-z0-9-]+$/).max(120) });

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });

  const [topic] = await db
    .select({ id: topics.id })
    .from(topics)
    .where(and(eq(topics.slug, parsed.data.topicSlug), isNull(topics.ownerId)));
  if (!topic) return NextResponse.json({ error: "Unknown topic" }, { status: 404 });

  try {
    const result = await generateLessonForTopic(user.id, topic.id);
    // Fact-checking is not run automatically (cost). It can be run manually: scripts/check-lessons.mts.
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AiBudgetError) return NextResponse.json({ error: err.message }, { status: 402 });
    if (err instanceof AiUnavailableError) return NextResponse.json({ error: "The AI service is unavailable right now." }, { status: 503 });
    console.error("lesson generation failed", err);
    return NextResponse.json({ error: "Couldn't write this lesson. Please try again." }, { status: 500 });
  }
}
