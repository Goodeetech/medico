import { NextResponse } from "next/server";
import { z } from "zod";
import { AiBudgetError, AiUnavailableError, assertBudget, streamChat } from "@/server/ai/client";
import { MODELS } from "@/server/ai/models";
import { getCurrentUser } from "@/server/auth";
import { addMessage, createThread, getThread, learnerCard, recentMessages, sectionContext } from "@/server/repos/tutor";
import { contextMessage, TUTOR_SYSTEM } from "@/server/tutor/prompt";

export const maxDuration = 120;

const body = z.object({
  threadId: z.uuid().optional(),
  sectionId: z.uuid().optional(),
  message: z.string().trim().min(1).max(2000),
});

/**
 * POST: ask the tutor. Streams the reply as plain text; the thread id comes back in `X-Thread-Id`.
 * The reply is saved only when it finishes, and closing the tutor cancels the model call.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const { message } = parsed.data;

  // Resolve the thread (must be the user's own) and the section it is anchored to (must be visible to them).
  let thread = parsed.data.threadId ? await getThread(user.id, parsed.data.threadId) : null;
  if (parsed.data.threadId && !thread) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const sectionId = thread ? thread.lessonSectionId : (parsed.data.sectionId ?? null);
  // Context, learner card, budget and history are independent: fetch them together (time to first word).
  const [section, learner, budget, history] = await Promise.all([
    sectionId ? sectionContext(user.id, sectionId) : Promise.resolve(null),
    learnerCard(user.id),
    assertBudget(user.id).then(
      () => null,
      (err: unknown) => err,
    ),
    thread ? recentMessages(user.id, thread.id) : Promise.resolve([]),
  ]);
  if (budget instanceof AiBudgetError) return NextResponse.json({ error: budget.message }, { status: 402 });
  if (budget) throw budget;
  if (sectionId && !section && !thread) return NextResponse.json({ error: "Not found" }, { status: 404 });

  thread ??= await createThread(user.id, { title: message, lessonSectionId: section ? sectionId : null, topicId: section?.topicId ?? null });
  // Saving the question doesn't need to finish before the model starts.
  const savedQuestion = addMessage(user.id, thread.id, "user", message);
  savedQuestion.catch(() => {}); // handled below; this stops it counting as an unhandled rejection meanwhile

  const messages = [
    { role: "system" as const, content: TUTOR_SYSTEM },
    { role: "system" as const, content: contextMessage(learner, section) },
    ...history,
    { role: "user" as const, content: message },
  ];
  const threadId = thread.id;
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let reply = "";
      try {
        for await (const delta of streamChat({ userId: user.id, feature: "tutor", model: MODELS.reasoning, reasoningEffort: "low", maxOutputTokens: 1800, messages, signal: request.signal, budgetChecked: true })) {
          reply += delta;
          controller.enqueue(encoder.encode(delta));
        }
        await savedQuestion;
        if (reply.trim()) await addMessage(user.id, threadId, "assistant", reply);
        controller.close();
      } catch (err) {
        await savedQuestion.catch(() => {});
        if (request.signal.aborted) return controller.close();
        console.error("tutor stream failed", err);
        const note = err instanceof AiUnavailableError ? "The AI service is unavailable right now." : "Sorry, I was interrupted. Please ask again.";
        controller.enqueue(encoder.encode(`${reply ? "\n\n" : ""}⚠ ${note}`));
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Thread-Id": threadId },
  });
}
