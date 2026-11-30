"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, Lightbulb, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type QuizOption = { id: string; label: string; text: string; isCorrect: boolean; rationale: string | null };
export type QuizQuestion = { id: string; tier: 1 | 2 | 3; stem: string; explanation: string; options: QuizOption[] };

const TIER = { 1: "Recall", 2: "Why?", 3: "Case" } as const;

/** Fisher–Yates; options are shuffled once per mount so position never gives the answer away. */
function shuffled<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Milliseconds since `start` (event-handler use only). */
function elapsedMs(start: number | null): number {
  return start === null ? 0 : Math.round(performance.now() - start);
}

function haptic(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Not supported (e.g. iOS Safari): silently skip.
  }
}

const noopSubscribe = () => () => {};

export function QuizCard({
  question,
  onAnswer,
  header,
}: {
  question: QuizQuestion;
  /** Called once, immediately on tap, with the client-side verdict (the server re-grades). */
  onAnswer: (optionId: string, correct: boolean, responseMs: number) => void;
  header?: React.ReactNode;
}) {
  // Shuffle once per mount, but only show the shuffled order in the browser: the server can't know the
  // same random order, and rendering a different one there breaks hydration (React error #418).
  const [order] = useState(() => shuffled(question.options));
  const inBrowser = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const options = inBrowser ? order : question.options;
  const [chosen, setChosen] = useState<string | null>(null);
  const shownAt = useRef<number | null>(null);
  useEffect(() => {
    shownAt.current = performance.now();
  }, []);

  const pick = (o: QuizOption) => {
    if (chosen) return;
    setChosen(o.id);
    haptic(o.isCorrect ? 12 : [20, 40, 20]);
    onAnswer(o.id, o.isCorrect, elapsedMs(shownAt.current));
  };

  const chosenOpt = options.find((o) => o.id === chosen);

  return (
    <div className="animate-fade-up">
      <div className="mb-3 flex items-center justify-between gap-3">
        <span
          className={cn(
            "inline-flex h-6 items-center rounded-md px-2 text-xs font-semibold ring-1 ring-inset",
            question.tier === 1 && "bg-surface-2 text-muted ring-border",
            question.tier === 2 && "bg-accent-soft text-accent ring-accent/15",
            question.tier === 3 && "bg-primary-soft text-primary-soft-fg ring-primary/15",
          )}
        >
          {TIER[question.tier]}
        </span>
        {header}
      </div>
      <h2 className="text-[1.0625rem] font-semibold leading-snug tracking-[-0.01em] sm:text-lg">{question.stem}</h2>

      <ul className="mt-5 space-y-2.5" role="list">
        {options.map((o) => {
          const state = !chosen ? "idle" : o.isCorrect ? "correct" : o.id === chosen ? "wrong" : "dim";
          return (
            <li key={o.id}>
              <button
                type="button"
                onClick={() => pick(o)}
                disabled={Boolean(chosen)}
                aria-pressed={o.id === chosen}
                className={cn(
                  "flex w-full items-start gap-3 rounded-xl border px-4 py-3.5 text-left text-[0.9375rem] leading-snug transition-[background-color,border-color,transform,opacity] duration-150",
                  state === "idle" && "border-border bg-surface shadow-xs hover:border-border-strong active:scale-[0.99] active:bg-surface-2",
                  state === "correct" && "border-success/40 bg-success-soft text-foreground",
                  state === "wrong" && "border-danger/40 bg-danger-soft text-foreground",
                  state === "dim" && "border-border bg-surface opacity-55",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "mt-px flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ring-1 ring-inset",
                    state === "idle" && "bg-surface-2 text-muted ring-border",
                    state === "correct" && "bg-success text-white ring-transparent",
                    state === "wrong" && "bg-danger text-white ring-transparent",
                    state === "dim" && "bg-surface-2 text-subtle ring-border",
                  )}
                >
                  {state === "correct" ? <Check className="size-3.5" strokeWidth={3} /> : state === "wrong" ? <X className="size-3.5" strokeWidth={3} /> : null}
                </span>
                <span className="min-w-0 flex-1">{o.text}</span>
              </button>
            </li>
          );
        })}
      </ul>

      {chosenOpt ? (
        <div
          role="status"
          className={cn(
            "mt-4 animate-fade-up rounded-xl p-4 ring-1 ring-inset",
            chosenOpt.isCorrect ? "bg-success-soft ring-success/20" : "bg-surface-2 ring-border",
          )}
        >
          <p className={cn("text-sm font-semibold", chosenOpt.isCorrect ? "text-success" : "text-foreground")}>
            {chosenOpt.isCorrect ? "Correct" : "Not quite. Here's the thinking:"}
          </p>
          {chosenOpt.rationale ? <p className="mt-1 text-sm leading-relaxed text-foreground-2">{chosenOpt.rationale}</p> : null}
          <p className="mt-3 flex gap-2 border-t border-border/70 pt-3 text-sm leading-relaxed text-muted">
            <Lightbulb className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            <span>{question.explanation}</span>
          </p>
        </div>
      ) : null}
    </div>
  );
}
