"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ArrowRight, CalendarClock, Check, RotateCcw, Sparkles, Trophy, X } from "lucide-react";
import { submitDelayedCheckAction } from "@/app/(focus)/check/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { QuizCard, type QuizQuestion } from "./quiz-card";

type Answer = { questionId: string; optionId: string; responseMs: number };
type Result = Awaited<ReturnType<typeof submitDelayedCheckAction>>;

const whenFmt = new Intl.DateTimeFormat("en-GB", { weekday: "short", hour: "numeric", minute: "2-digit" });

/** The 24-hour check: a short mixed quiz that turns "explained back" into "learned". */
export function DelayedCheck({ lessonId, title, backHref, questions }: { lessonId: string; title: string; backHref: string; questions: QuizQuestion[] }) {
  const [phase, setPhase] = useState<"intro" | "quiz" | "result">("intro");
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [answered, setAnswered] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const q = questions[i];
  const needed = Math.ceil(questions.length * 0.8);

  const next = () => {
    if (i + 1 < questions.length) {
      setI(i + 1);
      setAnswered(false);
      return;
    }
    setError(null);
    start(async () => {
      try {
        setResult(await submitDelayedCheckAction({ lessonId, answers }));
        setPhase("result");
        window.scrollTo({ top: 0 });
      } catch {
        setError("Couldn't save your answers. Check your connection and try again.");
      }
    });
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-2xl items-center gap-3 px-4">
          <Link href={backHref} aria-label="Close" className="-ml-1.5 flex size-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2">
            <X className="size-5" aria-hidden />
          </Link>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={phase === "result" ? questions.length : i} aria-label="Check progress">
            <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${Math.max(3, ((phase === "result" ? questions.length : i + (answered ? 1 : 0)) / questions.length) * 100)}%` }} />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-32 pt-6 sm:pt-8">
        {phase === "intro" ? (
          <div className="flex flex-col items-center pt-8 text-center animate-fade-up">
            <div className="flex size-20 items-center justify-center rounded-full bg-primary-soft text-primary ring-8 ring-primary-soft/40">
              <CalendarClock className="size-9" aria-hidden />
            </div>
            <p className="mt-6 text-xs font-semibold uppercase tracking-[0.09em] text-primary">24-hour check</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-[-0.02em]">{title}</h1>
            <p className="mt-2 max-w-sm text-[0.9375rem] leading-relaxed text-muted">
              A day later, does it still stick? {questions.length} questions, including a case. Get {needed} right to mark this lesson <span className="font-semibold text-foreground">learned</span>.
            </p>
          </div>
        ) : null}

        {phase === "quiz" && q ? (
          <QuizCard
            key={q.id}
            question={q}
            onAnswer={(optionId, _correct, responseMs) => {
              setAnswered(true);
              setAnswers((a) => [...a, { questionId: q.id, optionId, responseMs }]);
            }}
            header={
              <span className="text-xs font-medium tabular-nums text-muted">
                {i + 1} of {questions.length}
              </span>
            }
          />
        ) : null}

        {phase === "result" && result ? (
          result.passed ? (
            <div className="flex flex-col items-center pt-8 text-center animate-fade-up">
              <div className="flex size-20 items-center justify-center rounded-full bg-success text-white shadow-lg ring-8 ring-success-soft">
                <Trophy className="size-9" aria-hidden />
              </div>
              <h1 className="mt-6 text-2xl font-semibold tracking-[-0.02em]">Learned</h1>
              <p className="mt-2 max-w-sm text-[0.9375rem] leading-relaxed text-muted">
                {result.correct}/{result.total} a day later. {title} has stuck. Your reviews will keep it that way.
              </p>
              {result.xp ? (
                <p className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-4 py-2 text-sm font-semibold text-primary-soft-fg">
                  <Sparkles className="size-4" aria-hidden />+{result.xp} XP
                </p>
              ) : null}
            </div>
          ) : (
            <div className="animate-fade-up pt-4">
              <div className="flex items-center gap-3">
                <div className="flex size-11 items-center justify-center rounded-full bg-accent-soft text-accent">
                  <RotateCcw className="size-5" aria-hidden />
                </div>
                <div>
                  <h1 className="text-xl font-semibold tracking-[-0.02em]">Not stuck yet</h1>
                  <p className="text-sm text-muted">
                    {result.correct}/{result.total} correct; {needed} needed. That&apos;s normal: forgetting a bit is how memory gets stronger.
                  </p>
                </div>
              </div>
              {result.reread.length ? (
                <>
                  <h2 className="mt-6 text-sm font-semibold">Re-read before the next check</h2>
                  <ul className="mt-2 space-y-1.5">
                    {result.reread.map((t) => (
                      <li key={t} className="flex items-start gap-2 text-sm text-foreground-2">
                        <ArrowRight className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                        {t}
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
              {result.nextDueAt ? (
                <p className="mt-6 flex items-center gap-2 rounded-xl bg-surface-2 px-3.5 py-2.5 text-sm text-muted">
                  <CalendarClock className="size-4 shrink-0" aria-hidden />
                  Next check opens {whenFmt.format(new Date(result.nextDueAt))}.
                </p>
              ) : null}
            </div>
          )
        ) : null}

        {error ? (
          <p role="alert" className="mt-4 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
            {error}
          </p>
        ) : null}
      </main>

      <footer className="pb-safe fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/90 backdrop-blur-xl">
        <div className="mx-auto max-w-2xl px-4 py-3">
          {phase === "intro" ? (
            <Button size="lg" className="w-full" onClick={() => setPhase("quiz")}>
              Start the check
              <ArrowRight aria-hidden />
            </Button>
          ) : null}
          {phase === "quiz" ? (
            <Button size="lg" className="w-full" onClick={next} disabled={!answered || pending}>
              {pending ? "Saving…" : i + 1 < questions.length ? "Next" : "Finish check"}
              {!pending ? (i + 1 < questions.length ? <ArrowRight aria-hidden /> : <Check aria-hidden />) : null}
            </Button>
          ) : null}
          {phase === "result" ? (
            <Link href={result?.passed ? "/" : backHref} className={cn(buttonVariants({ size: "lg" }), "w-full")}>
              {result?.passed ? "Back to home" : "Re-read the lesson"}
            </Link>
          ) : null}
        </div>
      </footer>
    </div>
  );
}
