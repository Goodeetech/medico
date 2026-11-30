import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/server/auth";
import { saveExamAnswer } from "@/server/repos/weekly-exam";

const params = z.object({ id: z.uuid() });
const body = z.object({ questionId: z.uuid(), optionId: z.uuid() });

/** Save one weekly-exam answer. Called with fetch keepalive, so it completes even if the page is closed. */
export async function POST(request: Request, ctx: RouteContext<"/api/exam/[id]/answer">) {
  const user = await getCurrentUser();
  const p = params.safeParse(await ctx.params);
  const b = body.safeParse(await request.json().catch(() => null));
  if (!p.success || !b.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  try {
    await saveExamAnswer(user.id, p.data.id, b.data.questionId, b.data.optionId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Not saved" }, { status: 409 });
  }
}
