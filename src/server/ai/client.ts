import "server-only";
import { and, eq, gte, sum } from "drizzle-orm";
import type { z } from "zod";
import { db } from "@/server/db/client";
import { aiUsage, userProfiles } from "@/server/db/schema";
import { estimateCostUsd } from "./models";

/**
 * Minimal provider client (OpenAI Chat Completions with strict JSON-schema output).
 * Kept behind this interface so the provider can change without touching features (D4).
 */

export class AiBudgetError extends Error {
  constructor(public spentUsd: number, public limitUsd: number) {
    super(`Monthly AI budget reached ($${spentUsd.toFixed(2)} of $${limitUsd.toFixed(2)}).`);
  }
}
export class AiUnavailableError extends Error {}

/** Refuse the call before spending anything if this month's estimate is at the user's ceiling. */
export async function assertBudget(userId: string): Promise<void> {
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const [[spent], [profile]] = await Promise.all([
    db.select({ total: sum(aiUsage.costUsd) }).from(aiUsage).where(and(eq(aiUsage.userId, userId), gte(aiUsage.createdAt, monthStart))),
    db.select({ limit: userProfiles.aiMonthlyBudgetUsd }).from(userProfiles).where(eq(userProfiles.userId, userId)),
  ]);
  const used = Number(spent?.total ?? 0);
  const limit = Number(profile?.limit ?? 30);
  if (used >= limit) throw new AiBudgetError(used, limit);
}

/** Text, or (for vision) text and image parts; images as data URLs. */
export type ContentPart = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string; detail?: "low" | "high" | "auto" } };
type Message = { role: "system" | "user" | "assistant"; content: string | ContentPart[] };

/**
 * Call a model and parse its output against `schema` (zod) after the provider enforced the
 * equivalent JSON schema. Retries once on transient failure. Logs usage for the budget guard.
 */
export async function generateStructured<T extends z.ZodType>(opts: {
  userId: string;
  feature: string;
  model: string;
  messages: Message[];
  name: string;
  jsonSchema: Record<string, unknown>;
  schema: T;
  timeoutMs?: number;
  /** Reasoning models only: "low" answers much faster (measured 1.7 s vs 7.2 s to first token). */
  reasoningEffort?: "low" | "medium" | "high";
}): Promise<z.infer<T>> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new AiUnavailableError("OPENAI_API_KEY is not set.");
  await assertBudget(opts.userId);

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        signal: AbortSignal.timeout(opts.timeoutMs ?? 240_000),
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model: opts.model,
          messages: opts.messages,
          response_format: { type: "json_schema", json_schema: { name: opts.name, strict: true, schema: opts.jsonSchema } },
          ...(opts.reasoningEffort ? { reasoning_effort: opts.reasoningEffort } : {}),
        }),
      });
      const body = (await res.json()) as {
        error?: { message: string };
        usage?: { prompt_tokens: number; completion_tokens: number };
        choices?: { message: { content: string | null; refusal?: string | null }; finish_reason: string }[];
      };
      const input = body.usage?.prompt_tokens ?? 0;
      const output = body.usage?.completion_tokens ?? 0;
      if (input || output) {
        await db.insert(aiUsage).values({
          userId: opts.userId,
          feature: opts.feature,
          model: opts.model,
          inputTokens: input,
          outputTokens: output,
          costUsd: estimateCostUsd(opts.model, input, output).toFixed(6),
        });
      }
      if (!res.ok || body.error) {
        // 4xx (other than rate limits) won't succeed on retry.
        if (res.status >= 400 && res.status < 500 && res.status !== 429) throw new AiUnavailableError(body.error?.message ?? `HTTP ${res.status}`);
        throw new Error(body.error?.message ?? `HTTP ${res.status}`);
      }
      const choice = body.choices?.[0];
      if (!choice?.message.content) throw new AiUnavailableError(choice?.message.refusal ?? "Empty response");
      if (choice.finish_reason === "length") throw new Error("Response was cut off (too long)");
      return opts.schema.parse(JSON.parse(choice.message.content));
    } catch (err) {
      if (err instanceof AiUnavailableError || err instanceof AiBudgetError) throw err;
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("AI request failed");
}

/**
 * Stream a plain-text reply token by token (Chat Completions, `stream: true`).
 * Budget-guarded; usage is logged from the final usage chunk, or estimated if the stream is cut
 * short (e.g. the student closed the tutor), so the monthly guard never undercounts.
 */
export async function* streamChat(opts: {
  userId: string;
  feature: string;
  model: string;
  messages: Message[];
  signal?: AbortSignal;
  reasoningEffort?: "low" | "medium" | "high";
  maxOutputTokens?: number;
  /** Set when the caller already ran assertBudget for this request. */
  budgetChecked?: boolean;
}): AsyncGenerator<string> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new AiUnavailableError("OPENAI_API_KEY is not set.");
  if (!opts.budgetChecked) await assertBudget(opts.userId);

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    signal: opts.signal ? AbortSignal.any([opts.signal, AbortSignal.timeout(90_000)]) : AbortSignal.timeout(90_000),
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: opts.model,
      messages: opts.messages,
      stream: true,
      stream_options: { include_usage: true },
      ...(opts.reasoningEffort ? { reasoning_effort: opts.reasoningEffort } : {}),
      ...(opts.maxOutputTokens ? { max_completion_tokens: opts.maxOutputTokens } : {}),
    }),
  });
  if (!res.ok || !res.body) {
    const text = await res.text().catch(() => "");
    if (res.status >= 400 && res.status < 500 && res.status !== 429) throw new AiUnavailableError(text.slice(0, 200) || `HTTP ${res.status}`);
    throw new Error(`HTTP ${res.status}`);
  }

  let usage: { prompt_tokens: number; completion_tokens: number } | null = null;
  let chars = 0;
  const logUsage = async () => {
    // ~4 characters per token when the stream ended before the usage chunk arrived.
    const input = usage?.prompt_tokens ?? Math.ceil(JSON.stringify(opts.messages).length / 4);
    const output = usage?.completion_tokens ?? Math.ceil(chars / 4);
    await db.insert(aiUsage).values({ userId: opts.userId, feature: opts.feature, model: opts.model, inputTokens: input, outputTokens: output, costUsd: estimateCostUsd(opts.model, input, output).toFixed(6) });
  };

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let i: number;
      while ((i = buf.indexOf("\n\n")) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 2);
        if (!line.startsWith("data:")) continue;
        const data = line.slice(5).trim();
        if (data === "[DONE]") continue;
        const chunk = JSON.parse(data) as { choices?: { delta?: { content?: string } }[]; usage?: { prompt_tokens: number; completion_tokens: number } };
        if (chunk.usage) usage = chunk.usage;
        const delta = chunk.choices?.[0]?.delta?.content;
        if (delta) {
          chars += delta.length;
          yield delta;
        }
      }
    }
  } finally {
    reader.cancel().catch(() => {});
    await logUsage().catch(() => {});
  }
}

/** Trusted medical sources the fact-checker may search (guidelines, peer-reviewed reference works, public-health bodies). */
export const TRUSTED_MEDICAL_DOMAINS = [
  "ncbi.nlm.nih.gov",
  "nice.org.uk",
  "who.int",
  "cdc.gov",
  "msdmanuals.com",
  "nhs.uk",
  "medlineplus.gov",
  "ncdc.gov.ng",
  "bmj.com",
  "thelancet.com",
  "nejm.org",
  "ahajournals.org",
  "escardio.org",
  "kdigo.org",
  "rcog.org.uk",
  "sign.ac.uk",
  "idsociety.org",
  "uptodate.com",
];

/**
 * Structured call with web search restricted to trusted domains (OpenAI Responses API).
 * Same budget guard and usage logging as generateStructured.
 */
export async function generateStructuredWithSearch<T extends z.ZodType>(opts: {
  userId: string;
  feature: string;
  model: string;
  instructions: string;
  input: string;
  name: string;
  jsonSchema: Record<string, unknown>;
  schema: T;
  domains?: string[];
  timeoutMs?: number;
}): Promise<z.infer<T>> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new AiUnavailableError("OPENAI_API_KEY is not set.");
  await assertBudget(opts.userId);

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        signal: AbortSignal.timeout(opts.timeoutMs ?? 180_000),
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model: opts.model,
          instructions: opts.instructions,
          input: opts.input,
          tools: [{ type: "web_search", filters: { allowed_domains: opts.domains ?? TRUSTED_MEDICAL_DOMAINS } }],
          text: { format: { type: "json_schema", name: opts.name, strict: true, schema: opts.jsonSchema } },
        }),
      });
      const body = (await res.json()) as {
        error?: { message: string };
        usage?: { input_tokens: number; output_tokens: number };
        output?: { type: string; content?: { type: string; text?: string; refusal?: string }[] }[];
      };
      const input = body.usage?.input_tokens ?? 0;
      const output = body.usage?.output_tokens ?? 0;
      if (input || output) {
        await db.insert(aiUsage).values({
          userId: opts.userId,
          feature: opts.feature,
          model: opts.model,
          inputTokens: input,
          outputTokens: output,
          costUsd: estimateCostUsd(opts.model, input, output).toFixed(6),
        });
      }
      if (!res.ok || body.error) {
        if (res.status >= 400 && res.status < 500 && res.status !== 429) throw new AiUnavailableError(body.error?.message ?? `HTTP ${res.status}`);
        throw new Error(body.error?.message ?? `HTTP ${res.status}`);
      }
      const text = body.output?.find((o) => o.type === "message")?.content?.find((c) => c.type === "output_text")?.text;
      if (!text) throw new AiUnavailableError("Empty response");
      return opts.schema.parse(JSON.parse(text));
    } catch (err) {
      if (err instanceof AiUnavailableError || err instanceof AiBudgetError) throw err;
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("AI request failed");
}
