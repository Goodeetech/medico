/**
 * Model routing (docs/ARCHITECTURE.md §4.1). The ONLY place model IDs live.
 * Override any of them with env vars without touching code.
 *
 * Prices are per 1M tokens (input / output), taken from public listings on 2026-11-20 and used
 * only for the budget estimate. Check https://openai.com/api/pricing and update if they change.
 */
export const MODELS = {
  /** Teaching content, grading, assessment: judgement-heavy work. */
  reasoning: process.env.AI_MODEL_REASONING ?? "gpt-6.1-sol",
  /** High-volume generation where consistency matters. */
  standard: process.env.AI_MODEL_STANDARD ?? "gpt-6.1-sol",
  /** Classification, routing, short recaps. */
  small: process.env.AI_MODEL_SMALL ?? "gpt-6-luna",
  /** Latency-critical chat turns (simulated patient): fastest in our timing test (~1.1 s). */
  fast: process.env.AI_MODEL_FAST ?? "gpt-5.4-mini",
} as const;

const PRICES_PER_MTOK: Record<string, { input: number; output: number }> = {
  "gpt-6.1-sol": { input: 2, output: 10 },
  "gpt-6.1-terra": { input: 1, output: 5 },
  "gpt-6-luna": { input: 0.1, output: 0.5 },
  "gpt-5.4-mini": { input: 0.75, output: 4.5 },
};
/** Unknown model: assume an expensive one so the budget guard errs on the safe side. */
const FALLBACK_PRICE = { input: 10, output: 50 };

export function estimateCostUsd(model: string, inputTokens: number, outputTokens: number): number {
  const p = PRICES_PER_MTOK[model] ?? FALLBACK_PRICE;
  return (inputTokens * p.input + outputTokens * p.output) / 1_000_000;
}
