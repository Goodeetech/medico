"use client";

import { useState, useTransition } from "react";
import { AlertTriangle, ArrowRight, Check, Loader2, MessageSquareQuote, RotateCcw, Sparkles, X } from "lucide-react";
import { submitTeachBackAction } from "@/app/(app)/tutor/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { RichText } from "./rich-text";

const MIN_WORDS = 30;

type Result = { passed: boolean; score: number; covered: string[]; missed: string[]; misconceptions: string[]; fix: string; xp: number; checkDueAt: Date | null };

/** "Explain it back": the lesson only counts as learned once the student can teach it. */
export function TeachBack({
  lessonId,
  title,
  prompt,
  onPassed,
  onLater,
  onAskTutor,
}: {
  lessonId: string;
  title: string;
  prompt: string;
  onPassed: (xp: number, checkDueAt: Date | null) => void;
  onLater: () => void;
  onAskTutor?: () => void;
}) {
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const words = answer.trim() ? answer.trim().split(/\s+/).length : 0;

  const submit = () => {
    setError(null);
    start(async () => {
      try {
        const res = await submitTeachBackAction({ lessonId, title, answer });
        if ("error" in res) setError(res.error);
        else if ("tooShort" in res) setError(`Write at least ${MIN_WORDS} words so your understanding can be judged.`);
        else setResult(res);
      } catch {
        setError("Couldn't mark it. Check your connection and try again.");
      }
    });
  };

  if (result) {
    const pct = Math.round(result.score * 100);
    return (
      <div className="animate-fade-up space-y-5 pb-4">
        <div className="flex items-center gap-4">
          <div className={cn("flex size-16 shrink-0 items-center justify-center rounded-full text-lg font-semibold tabular-nums", result.passed ? "bg-success text-white" : "bg-accent-soft text-accent")}>{pct}%</div>
          <div>
            <h1 className="text-xl font-semibold tracking-[-0.02em]">{result.passed ? "You can teach it" : "Not quite there yet"}</h1>
            <p className="text-sm text-muted">{result.passed ? "That's real understanding. This lesson now counts as learned." : "70% with no serious error is needed. Read the fix below and try again."}</p>
          </div>
        </div>
        {result.xp > 0 ? (
          <p className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-4 py-2 text-sm font-semibold text-primary-soft-fg">
            <Sparkles className="size-4" aria-hidden />+{result.xp} XP
          </p>
        ) : null}
        <FeedbackList tone="success" title="You explained" items={result.covered} />
        <FeedbackList tone="muted" title="You missed" items={result.missed} />
        <FeedbackList tone="danger" title="Not right" items={result.misconceptions} />
        <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.08em] text-primary">The key fix</p>
          <RichText text={result.fix} className="text-[0.9375rem]" />
        </div>
        <div className="flex flex-col gap-2.5">
          {result.passed ? (
            <Button size="lg" onClick={() => onPassed(result.xp, result.checkDueAt)}>
              Continue
              <ArrowRight aria-hidden />
            </Button>
          ) : (
            <>
              <Button size="lg" onClick={() => setResult(null)}>
                <RotateCcw aria-hidden />
                Try again
              </Button>
              {onAskTutor ? (
                <Button size="lg" variant="secondary" onClick={onAskTutor}>
                  Ask the tutor about it
                </Button>
              ) : null}
              <Button size="lg" variant="ghost" onClick={onLater}>
                Do it later
              </Button>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-up space-y-4 pb-4">
      <div className="rounded-xl bg-brand-navy p-4 text-white ring-1 ring-white/5">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.09em] text-[#5fd8cb]">
          <MessageSquareQuote className="size-4" aria-hidden />
          Explain it back
        </p>
        <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-white/90">{prompt}</p>
      </div>
      <p className="text-sm leading-relaxed text-muted">If you can teach it, you understand it. Write it your way, in plain sentences; spelling and style don&apos;t matter.</p>
      <div>
        <textarea
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          rows={9}
          maxLength={6000}
          aria-label="Your explanation"
          placeholder="Start with the main idea, then explain why…"
          className="w-full rounded-control border border-border bg-surface px-3.5 py-3 text-[0.9375rem] leading-relaxed shadow-xs focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary/15"
        />
        <p className={cn("mt-1 text-right text-xs tabular-nums", words >= MIN_WORDS ? "text-success" : "text-subtle")}>
          {words} / {MIN_WORDS}+ words
        </p>
      </div>
      {error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
          {error}
        </p>
      ) : null}
      <div className="flex flex-col gap-2.5">
        <Button size="lg" onClick={submit} disabled={pending || words < MIN_WORDS}>
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Check aria-hidden />}
          {pending ? "Marking your explanation…" : "Mark my explanation"}
        </Button>
        <Button size="lg" variant="ghost" onClick={onLater} disabled={pending}>
          Do it later
        </Button>
      </div>
    </div>
  );
}

function FeedbackList({ title, items, tone }: { title: string; items: string[]; tone: "success" | "muted" | "danger" }) {
  if (items.length === 0) return null;
  const Icon = tone === "success" ? Check : tone === "danger" ? AlertTriangle : X;
  return (
    <div>
      <h2 className="mb-2 text-sm font-semibold">{title}</h2>
      <ul className="space-y-1.5">
        {items.map((it) => (
          <li key={it} className="flex items-start gap-2 text-sm leading-relaxed text-foreground-2">
            <Icon className={cn("mt-0.5 size-4 shrink-0", tone === "success" ? "text-success" : tone === "danger" ? "text-danger" : "text-subtle")} aria-hidden />
            {it}
          </li>
        ))}
      </ul>
    </div>
  );
}
