"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowUp, BookOpen, Loader2, Timer, X } from "lucide-react";
import { narrateAction, submitStationAction } from "@/app/(focus)/station/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Phase = "reading" | "station" | "questions";
type Entry = { seq: number; input: string; output: string };

export function StationPlayer({
  attempt,
}: {
  attempt: {
    id: string;
    station: { title: string; task: string; scenario: string; durationS: number; readingS: number; questions: { id: string; question: string }[] };
    log: Entry[];
  };
}) {
  const router = useRouter();
  const st = attempt.station;
  // A resumed attempt skips reading time.
  const [phase, setPhase] = useState<Phase>(attempt.log.length ? "station" : "reading");
  const [log, setLog] = useState<Entry[]>(attempt.log);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, startSubmit] = useTransition();
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [log.length, busy]);

  const send = async () => {
    const t = text.trim();
    if (!t || busy) return;
    setText("");
    setBusy(true);
    setError(null);
    setLog((l) => [...l, { seq: l.length, input: t, output: "" }]);
    try {
      const r = await narrateAction({ attemptId: attempt.id, text: t });
      setLog((l) => l.map((e, i) => (i === l.length - 1 ? { ...e, output: r.output } : e)));
    } catch {
      setLog((l) => l.slice(0, -1));
      setText(t);
      setError("Couldn't reach the examiner. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const submit = () => {
    setError(null);
    startSubmit(async () => {
      try {
        await submitStationAction({ attemptId: attempt.id, answers: st.questions.map((q) => ({ id: q.id, answer: answers[q.id] ?? "" })) });
        router.push(`/station/${attempt.id}/result`);
      } catch {
        setError("Couldn't submit. Check your connection and try again.");
      }
    });
  };

  return (
    <div className="flex h-dvh flex-col bg-background">
      <header className="shrink-0 border-b border-border bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-2xl items-center gap-3 px-4">
          <Link href="/osce" aria-label="Leave station" className="-ml-1.5 flex size-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2">
            <X className="size-5" aria-hidden />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{st.title}</p>
            <p className="truncate text-[0.6875rem] text-muted">
              {phase === "reading" ? "Reading time" : phase === "station" ? "Station in progress" : "Examiner questions"} · fictional patient
            </p>
          </div>
          {phase === "reading" ? <Clock seconds={st.readingS} onDone={() => setPhase("station")} tone="neutral" /> : null}
          {phase === "station" ? <Clock seconds={st.durationS} onDone={() => setPhase("questions")} tone="danger" /> : null}
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 overflow-y-auto px-4 py-4">
        {phase === "reading" ? (
          <div className="animate-fade-up space-y-4">
            <div className="rounded-card border border-border bg-surface p-5 shadow-sm">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-primary">
                <BookOpen className="size-4" aria-hidden />
                Candidate instructions
              </p>
              <p className="mt-3 text-[0.9375rem] font-medium leading-relaxed">{st.scenario}</p>
              <p className="mt-2 text-[0.9375rem] leading-relaxed text-foreground-2">{st.task}</p>
            </div>
            <p className="text-sm leading-relaxed text-muted">
              During the station, type what you do step by step, e.g. &quot;I clean my hands, introduce myself and ask for consent&quot;. The finding
              for each step appears as you do it. Order matters.
            </p>
            <Button size="lg" className="w-full" onClick={() => setPhase("station")}>
              Start the station now
            </Button>
          </div>
        ) : null}

        {phase === "station" ? (
          <div className="space-y-3">
            <p className="rounded-xl bg-surface-2 px-3.5 py-2.5 text-xs leading-relaxed text-muted">{st.task}</p>
            {log.map((e) => (
              <div key={e.seq} className="space-y-2">
                <div className="flex justify-end">
                  <p className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-3.5 py-2.5 text-[0.9375rem] leading-snug text-primary-foreground">{e.input}</p>
                </div>
                {e.output ? (
                  <p className="max-w-[90%] whitespace-pre-line rounded-2xl rounded-bl-md border border-border bg-surface px-3.5 py-2.5 text-sm leading-relaxed text-foreground-2 shadow-xs">{e.output}</p>
                ) : null}
              </div>
            ))}
            {busy ? (
              <span className="flex w-fit items-center gap-1.5 rounded-2xl border border-border bg-surface px-3.5 py-2.5 text-sm text-muted">
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
                Examining…
              </span>
            ) : null}
            <div ref={endRef} />
          </div>
        ) : null}

        {phase === "questions" ? (
          <div className="animate-fade-up space-y-4">
            <p className="text-sm text-muted">The examiner asks:</p>
            {st.questions.map((q, i) => (
              <label key={q.id} className="block">
                <span className="text-sm font-semibold">
                  {i + 1}. {q.question}
                </span>
                <textarea
                  value={answers[q.id] ?? ""}
                  onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                  rows={3}
                  className="mt-1.5 w-full rounded-control border border-border bg-surface px-3 py-2.5 text-[0.9375rem] shadow-xs focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary/15"
                />
              </label>
            ))}
            <Button size="lg" className="w-full" onClick={submit} disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden /> Examiner is marking…
                </>
              ) : (
                "Submit to the examiner"
              )}
            </Button>
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="mt-4 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
            {error}
          </p>
        ) : null}
      </main>

      {phase === "station" ? (
        <div className="pb-safe shrink-0 border-t border-border bg-background">
          <form
            className="mx-auto flex max-w-2xl items-end gap-2 px-4 pt-3"
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send();
                }
              }}
              rows={1}
              maxLength={800}
              placeholder="Describe what you do…"
              aria-label="Describe what you do"
              className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border border-border bg-surface px-4 py-2.5 text-[0.9375rem] shadow-xs focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary/15"
            />
            <button type="submit" disabled={!text.trim() || busy} aria-label="Send" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xs disabled:opacity-40">
              <ArrowUp className="size-5" aria-hidden />
            </button>
          </form>
          <div className="mx-auto max-w-2xl px-4 pb-3 pt-2">
            <button type="button" onClick={() => setPhase("questions")} className="w-full rounded-lg py-2 text-center text-[0.8125rem] font-medium text-primary hover:bg-primary-soft">
              I&apos;ve finished: go to examiner questions
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Countdown from `seconds` (starts when shown). */
function Clock({ seconds, onDone, tone }: { seconds: number; onDone: () => void; tone: "neutral" | "danger" }) {
  const [left, setLeft] = useState(seconds);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const end = Date.now() + seconds * 1000;
    let fired = false;
    const t = setInterval(() => {
      const s = Math.max(0, Math.round((end - Date.now()) / 1000));
      setLeft(s);
      if (s === 0 && !fired) {
        fired = true;
        done.current();
      }
    }, 500);
    return () => clearInterval(t);
  }, [seconds]);
  return (
    <span
      className={cn(
        "flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold tabular-nums",
        tone === "danger" && left < 60 ? "bg-danger-soft text-danger" : "bg-surface-2 text-foreground",
      )}
    >
      <Timer className="size-4" aria-hidden />
      {String(Math.floor(left / 60)).padStart(2, "0")}:{String(left % 60).padStart(2, "0")}
    </span>
  );
}
