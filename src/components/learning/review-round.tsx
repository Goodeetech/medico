"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ArrowRight, Flame, PartyPopper, Sparkles, X } from "lucide-react";
import { answerReviewAction, finishRoundAction } from "@/app/(app)/learn/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { QuizCard, type QuizQuestion } from "./quiz-card";

export type RoundItem =
  | { reviewItemId: string; kind: "question"; topicTitle: string; question: QuizQuestion }
  | { reviewItemId: string; kind: "flashcard"; topicTitle: string; front: string; back: string };

type Confidence = 1 | 2 | 3;
const CONFIDENCE: { value: Confidence; label: string }[] = [
  { value: 1, label: "Guess" },
  { value: 2, label: "Unsure" },
  { value: 3, label: "Sure" },
];
const GRADES = [
  { grade: 1 as const, label: "Forgot", tone: "border-danger/30 text-danger" },
  { grade: 2 as const, label: "Hard", tone: "border-warning/30 text-warning" },
  { grade: 3 as const, label: "Got it", tone: "border-success/30 text-success" },
  { grade: 4 as const, label: "Easy", tone: "border-primary/30 text-primary" },
];

export function ReviewRound({ items, title }: { items: RoundItem[]; title: string }) {
  const [i, setI] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [confidence, setConfidence] = useState<Confidence | null>(null);
  const [combo, setCombo] = useState(0);
  const [best, setBest] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [xp, setXp] = useState(0);
  const [done, setDone] = useState(false);
  const [, startTransition] = useTransition();
  const item = items[i];

  const record = (wasCorrect: boolean, payload: Parameters<typeof answerReviewAction>[0]) => {
    const nextCombo = wasCorrect ? combo + 1 : 0;
    setCombo(nextCombo);
    setBest((b) => Math.max(b, nextCombo));
    if (wasCorrect) setCorrect((c) => c + 1);
    setAnswered(true);
    // Save in the background; the UI never waits on the network.
    startTransition(async () => {
      try {
        const res = await answerReviewAction(payload);
        setXp((x) => x + res.xp);
      } catch {
        // A failed save leaves the card due; it will simply come back next round.
      }
    });
  };

  const advance = () => {
    if (i + 1 < items.length) {
      setI(i + 1);
      setAnswered(false);
      setFlipped(false);
      setConfidence(null);
      return;
    }
    setDone(true);
    startTransition(async () => {
      try {
        const res = await finishRoundAction({ correct, total: items.length });
        setXp((x) => x + res.xp);
      } catch {
        // Round bonus is best-effort.
      }
    });
  };

  if (done) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center animate-fade-up">
        <div className="flex size-20 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg ring-8 ring-primary-soft">
          <PartyPopper className="size-9" aria-hidden />
        </div>
        <h1 className="mt-6 text-2xl font-semibold tracking-[-0.02em]">Round complete</h1>
        <p className="mt-2 text-[0.9375rem] text-muted">
          {correct}/{items.length} correct{best >= 3 ? ` · best combo ×${best}` : ""}
        </p>
        <p className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-4 py-2 text-sm font-semibold text-primary-soft-fg">
          <Sparkles className="size-4" aria-hidden />+{xp} XP
        </p>
        <p className="mt-6 max-w-xs text-sm leading-relaxed text-muted">
          Each card has been rescheduled. The ones you found hard come back sooner.
        </p>
        <Button asChild size="lg" className="mt-8 w-full max-w-xs">
          <Link href="/">Back to Home</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-2xl items-center gap-3 px-4">
          <Link href="/" aria-label="Close round" className="-ml-1.5 flex size-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-foreground">
            <X className="size-5" aria-hidden />
          </Link>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-label={title} aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={i + (answered ? 1 : 0)}>
            <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${((i + (answered ? 1 : 0)) / items.length) * 100}%` }} />
          </div>
          {combo >= 2 ? (
            <span className="flex items-center gap-1 text-xs font-semibold tabular-nums text-warning animate-fade-in">
              <Flame className="size-4" aria-hidden />×{combo}
            </span>
          ) : null}
          <span className="text-xs font-medium tabular-nums text-muted">
            {i + 1}/{items.length}
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-32 pt-6">
        <p className="mb-4 text-xs font-semibold uppercase tracking-[0.09em] text-primary">{item.topicTitle}</p>

        {item.kind === "question" ? (
          <>
            {!answered ? (
              <div className="mb-4 flex items-center gap-2" role="radiogroup" aria-label="How sure are you?">
                <span className="mr-1 text-xs text-muted">How sure?</span>
                {CONFIDENCE.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    role="radio"
                    aria-checked={confidence === c.value}
                    onClick={() => setConfidence(c.value)}
                    className={cn(
                      "h-7 rounded-full px-3 text-xs font-medium ring-1 ring-inset transition-colors",
                      confidence === c.value ? "bg-foreground text-background ring-transparent" : "bg-surface text-muted ring-border",
                    )}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            ) : null}
            <QuizCard
              key={item.reviewItemId}
              question={item.question}
              onAnswer={(optionId, ok, responseMs) =>
                record(ok, { kind: "question", reviewItemId: item.reviewItemId, optionId, confidence: confidence ?? 2, responseMs, combo })
              }
            />
          </>
        ) : (
          <div key={item.reviewItemId} className="animate-fade-up">
            <button
              type="button"
              onClick={() => setFlipped(true)}
              disabled={flipped}
              className="flex min-h-56 w-full flex-col items-center justify-center rounded-card border border-border bg-surface p-6 text-center shadow-md transition-transform active:scale-[0.99]"
            >
              <span className="text-xs font-semibold uppercase tracking-[0.09em] text-muted">{flipped ? "Answer" : "Recall it"}</span>
              <span className="mt-3 text-lg font-semibold leading-snug">{item.front}</span>
              {flipped ? (
                <span className="mt-4 border-t border-border pt-4 text-[0.9375rem] leading-relaxed text-foreground-2 animate-fade-in">{item.back}</span>
              ) : (
                <span className="mt-6 text-sm text-primary">Tap to reveal</span>
              )}
            </button>
          </div>
        )}
      </main>

      <footer className="pb-safe fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/90 backdrop-blur-xl">
        <div className="mx-auto max-w-2xl px-4 py-3">
          {item.kind === "flashcard" && flipped && !answered ? (
            <div className="grid grid-cols-4 gap-2">
              {GRADES.map((g) => (
                <button
                  key={g.grade}
                  type="button"
                  onClick={() => record(g.grade >= 3, { kind: "flashcard", reviewItemId: item.reviewItemId, grade: g.grade, combo })}
                  className={cn("h-12 rounded-control border bg-surface text-sm font-semibold shadow-xs active:scale-[0.98]", g.tone)}
                >
                  {g.label}
                </button>
              ))}
            </div>
          ) : (
            <Button size="lg" className="w-full" onClick={item.kind === "flashcard" && !flipped ? () => setFlipped(true) : advance} disabled={item.kind === "question" && !answered}>
              {item.kind === "flashcard" && !flipped ? "Show answer" : i + 1 < items.length ? "Next" : "Finish round"}
              <ArrowRight aria-hidden />
            </Button>
          )}
        </div>
      </footer>
    </div>
  );
}
