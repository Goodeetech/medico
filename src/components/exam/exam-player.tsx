"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, Check, CloudOff, LayoutGrid, Loader2, Timer, X } from "lucide-react";
import { submitWeeklyExamAction } from "@/app/(focus)/exam/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Q = { id: string; tier: 1 | 2 | 3; stem: string; options: { id: string; text: string }[] };
const TIER = { 1: "Recall", 2: "Why?", 3: "Case" } as const;

/**
 * Timed weekly exam. Answers are hidden until the end (exam conditions), saved as they are
 * chosen (a reload resumes where you were), and the paper is submitted when time runs out.
 */
const localKey = (examId: string) => `medico:exam:${examId}`;
function readLocal(examId: string): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(localKey(examId)) ?? "{}") as Record<string, string>;
  } catch {
    return {};
  }
}
function writeLocal(examId: string, answers: Record<string, string>) {
  try {
    localStorage.setItem(localKey(examId), JSON.stringify(answers));
  } catch {
    // Private mode or storage full: the server copy still exists.
  }
}

export function ExamPlayer({ examId, secondsLeft, questions, saved }: { examId: string; secondsLeft: number; questions: Q[]; saved: Record<string, string> }) {
  const router = useRouter();
  const [i, setI] = useState(() => Math.max(0, questions.findIndex((q) => !saved[q.id])));
  const [answers, setAnswers] = useState<Record<string, string>>(saved);
  const [unsaved, setUnsaved] = useState<Set<string>>(new Set());
  const [grid, setGrid] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, startSubmit] = useTransition();
  /** When the paper closes (set when the clock starts, from the server's time left). */
  const endAt = useRef<number | null>(null);
  const [left, setLeft] = useState(secondsLeft);
  const submittedRef = useRef(false);

  const q = questions[i];
  const answered = questions.filter((x) => answers[x.id]).length;
  const unanswered = questions.length - answered;

  // Each answer is saved on its own request (keepalive: it completes even if the page is closed),
  // and kept on the phone until the paper is marked.
  const save = useCallback(
    async (questionId: string, optionId: string) => {
      const ok = await fetch(`/api/exam/${examId}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId, optionId }),
        keepalive: true,
      })
        .then((r) => r.ok)
        .catch(() => false);
      setUnsaved((u) => {
        const next = new Set(u);
        if (ok) next.delete(questionId);
        else next.add(questionId);
        return next;
      });
      return ok;
    },
    [examId],
  );

  // Coming back to the paper: restore and re-send any answer that never reached the server.
  useEffect(() => {
    const local = readLocal(examId);
    const missing = Object.entries(local).filter(([q, o]) => saved[q] !== o && questions.some((x) => x.id === q));
    if (missing.length === 0) return;
    // One-time restore from the phone's own storage (only readable in the browser, so not during render).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAnswers((a) => ({ ...a, ...Object.fromEntries(missing) }));
    for (const [q, o] of missing) void save(q, o);
  }, [examId, questions, saved, save]);

  const submit = useCallback(() => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setError(null);
    startSubmit(async () => {
      try {
        // The whole sheet goes with the submit, so nothing still in flight can be lost.
        await submitWeeklyExamAction({ examId, answers });
        try {
          localStorage.removeItem(localKey(examId));
        } catch {
          // ignore
        }
        router.replace(`/exam/${examId}/result`);
      } catch {
        submittedRef.current = false;
        setError("Couldn't submit. Check your connection and try again; your answers are saved.");
      }
    });
  }, [answers, examId, router]);

  // Clock: counts down from the server's time left; submits automatically at zero.
  useEffect(() => {
    endAt.current ??= Date.now() + secondsLeft * 1000;
    const t = setInterval(() => {
      const s = Math.max(0, Math.round((endAt.current! - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) {
        clearInterval(t);
        submit();
      }
    }, 500);
    return () => clearInterval(t);
  }, [submit, secondsLeft]);

  const choose = (optionId: string) => {
    const next = { ...answers, [q.id]: optionId };
    setAnswers(next);
    writeLocal(examId, next);
    void save(q.id, optionId);
  };

  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-2xl items-center gap-3 px-4">
          <Link href="/review" aria-label="Leave (the clock keeps running)" className="-ml-1.5 flex size-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2">
            <X className="size-5" aria-hidden />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Weekly exam</p>
            <p className="text-[0.6875rem] tabular-nums text-muted">
              {answered}/{questions.length} answered
            </p>
          </div>
          <button type="button" onClick={() => setGrid((g) => !g)} aria-label="All questions" aria-expanded={grid} className="flex size-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2">
            <LayoutGrid className="size-5" aria-hidden />
          </button>
          <span className={cn("flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold tabular-nums", left < 120 ? "bg-danger-soft text-danger" : "bg-surface-2 text-foreground")} role="timer" aria-label={`${mm} minutes ${ss} seconds left`}>
            <Timer className="size-4" aria-hidden />
            {mm}:{ss}
          </span>
        </div>
        {grid ? (
          <div className="mx-auto max-w-2xl border-t border-border px-4 py-3">
            <div className="grid grid-cols-10 gap-1.5">
              {questions.map((x, k) => (
                <button
                  key={x.id}
                  type="button"
                  onClick={() => {
                    setI(k);
                    setGrid(false);
                    setConfirming(false);
                  }}
                  aria-label={`Question ${k + 1}${answers[x.id] ? ", answered" : ""}`}
                  className={cn(
                    "flex aspect-square items-center justify-center rounded-md text-xs font-semibold tabular-nums ring-1 ring-inset",
                    k === i ? "ring-2 ring-primary" : "ring-border",
                    answers[x.id] ? "bg-primary text-primary-foreground ring-transparent" : "bg-surface text-muted",
                  )}
                >
                  {k + 1}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setGrid(false);
                setConfirming(true);
              }}
              className="mt-3 w-full rounded-lg py-2 text-center text-[0.8125rem] font-medium text-primary hover:bg-primary-soft"
            >
              Finish and submit now
            </button>
          </div>
        ) : null}
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-36 pt-6">
        {confirming ? (
          <div className="animate-fade-up pt-6 text-center">
            <h1 className="text-xl font-semibold tracking-[-0.02em]">Submit your paper?</h1>
            <p className="mt-2 text-[0.9375rem] text-muted">
              {unanswered ? `${unanswered} ${unanswered === 1 ? "question is" : "questions are"} unanswered and will count as wrong.` : "All questions answered."} You&apos;ll see your marks and every explanation straight away.
            </p>
          </div>
        ) : q ? (
          <div key={q.id} className="animate-fade-up">
            <div className="mb-3 flex items-center justify-between gap-3">
              <span
                className={cn(
                  "inline-flex h-6 items-center rounded-md px-2 text-xs font-semibold ring-1 ring-inset",
                  q.tier === 1 && "bg-surface-2 text-muted ring-border",
                  q.tier === 2 && "bg-accent-soft text-accent ring-accent/15",
                  q.tier === 3 && "bg-primary-soft text-primary-soft-fg ring-primary/15",
                )}
              >
                {TIER[q.tier]}
              </span>
              <span className="flex items-center gap-1.5 text-xs font-medium tabular-nums text-muted">
                {unsaved.has(q.id) ? <CloudOff className="size-3.5 text-warning" aria-label="Not saved yet" /> : null}
                Question {i + 1} of {questions.length}
              </span>
            </div>
            <h2 className="text-[1.0625rem] font-semibold leading-snug tracking-[-0.01em] sm:text-lg">{q.stem}</h2>
            <ul className="mt-5 space-y-2.5" role="radiogroup" aria-label="Answers">
              {q.options.map((o, k) => {
                const picked = answers[q.id] === o.id;
                return (
                  <li key={o.id}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={picked}
                      onClick={() => choose(o.id)}
                      className={cn(
                        "flex w-full items-start gap-3 rounded-xl border px-4 py-3.5 text-left text-[0.9375rem] leading-snug transition-[background-color,border-color,transform] duration-150 active:scale-[0.99]",
                        picked ? "border-primary bg-primary-soft/60 ring-1 ring-primary" : "border-border bg-surface shadow-xs hover:border-border-strong",
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "mt-px flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ring-1 ring-inset",
                          picked ? "bg-primary text-primary-foreground ring-transparent" : "bg-surface-2 text-muted ring-border",
                        )}
                      >
                        {String.fromCharCode(65 + k)}
                      </span>
                      <span className="min-w-0 flex-1">{o.text}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className="mt-4 text-xs text-subtle">You can change your answer until you submit. Marks and explanations come at the end.</p>
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="mt-4 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
            {error}
          </p>
        ) : null}
      </main>

      <footer className="pb-safe fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-2xl gap-2.5 px-4 py-3">
          {confirming ? (
            <>
              <Button variant="secondary" size="lg" className="flex-1" onClick={() => setConfirming(false)} disabled={submitting}>
                Keep going
              </Button>
              <Button size="lg" className="flex-1" onClick={submit} disabled={submitting}>
                {submitting ? <Loader2 className="animate-spin" aria-hidden /> : <Check aria-hidden />}
                {submitting ? "Marking…" : "Submit"}
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" size="lg" className="w-14 shrink-0 px-0" onClick={() => setI((k) => Math.max(0, k - 1))} disabled={i === 0} aria-label="Previous question">
                <ArrowLeft aria-hidden />
              </Button>
              {i + 1 < questions.length ? (
                <Button size="lg" className="flex-1" onClick={() => setI((k) => k + 1)}>
                  {answers[q?.id ?? ""] ? "Next" : "Skip for now"}
                  <ArrowRight aria-hidden />
                </Button>
              ) : (
                <Button size="lg" className="flex-1" onClick={() => setConfirming(true)}>
                  Finish and submit
                  <Check aria-hidden />
                </Button>
              )}
            </>
          )}
        </div>
      </footer>
    </div>
  );
}
