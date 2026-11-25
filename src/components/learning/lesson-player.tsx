"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { AlertTriangle, ArrowRight, BookOpen, CalendarClock, Check, ChevronDown, ExternalLink, Flame, Lock, MessageCircleQuestion, Presentation, RotateCcw, ShieldCheck, Sparkles, Trophy, X } from "lucide-react";
import { submitCheckpointAction } from "@/app/(app)/learn/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { TutorSheet } from "@/components/tutor/tutor-sheet";
import { QuizCard, type QuizQuestion } from "./quiz-card";
import { RichText } from "./rich-text";
import { TeachBack } from "./teach-back";

export type PlayerSection = {
  id: string;
  seq: number;
  kind: string;
  title: string;
  bodyMd: string;
  status: "locked" | "open" | "passed" | "stuck";
  attempts: number;
  checkpoint: QuizQuestion[];
  /** Trusted pages this part was fact-checked against. */
  sources: { title: string; url: string }[];
  /** Lessons from the user's own slides: the slide text this part teaches, and AI notes on apparent slide errors. */
  slideFrom?: number | null;
  slideTo?: number | null;
  slides?: { n: number; text: string }[];
  concerns?: { slide: number; note: string }[];
};

/** The original slide text a part was taught from (collapsed by default). */
function FromYourSlides({ section }: { section: PlayerSection }) {
  if (!section.slides?.length) return null;
  const range = section.slideFrom === section.slideTo ? `slide ${section.slideFrom}` : `slides ${section.slideFrom}–${section.slideTo}`;
  return (
    <details className="group mt-8 rounded-xl border border-border bg-surface">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-medium text-foreground-2 [&::-webkit-details-marker]:hidden">
        <Presentation className="size-4 text-primary" aria-hidden />
        <span className="flex-1">From your {range}</span>
        <ChevronDown className="size-4 text-subtle transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="space-y-3 border-t border-border px-4 py-3">
        {section.slides.map((sl) => (
          <div key={sl.n}>
            <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-subtle">Slide {sl.n}</p>
            <p className="mt-1 whitespace-pre-line text-[0.8125rem] leading-relaxed text-muted">{sl.text || "(no text)"}</p>
          </div>
        ))}
      </div>
    </details>
  );
}

/** Where a slide seems to disagree with standard texts. An AI note, not a verified check. */
function SlideConcerns({ concerns }: { concerns?: { slide: number; note: string }[] }) {
  if (!concerns?.length) return null;
  return (
    <div className="mt-6 rounded-xl bg-warning-soft px-4 py-3 ring-1 ring-inset ring-warning/20">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-warning">
        <AlertTriangle className="size-3.5" aria-hidden />
        Worth confirming with your lecturer
      </p>
      <ul className="mt-1.5 space-y-1.5 text-[0.8125rem] leading-relaxed text-foreground-2">
        {concerns.map((c) => (
          <li key={`${c.slide}-${c.note.slice(0, 20)}`}>
            <span className="font-semibold">Slide {c.slide}:</span> {c.note}
          </li>
        ))}
      </ul>
      <p className="mt-1.5 text-[0.6875rem] text-muted">AI note comparing the slide with standard texts; not a verified check.</p>
    </div>
  );
}

/** "Checked against" list under each part: the trusted pages the content was verified with. */
function CheckedAgainst({ sources }: { sources: { title: string; url: string }[] }) {
  if (sources.length === 0) return null;
  const host = (url: string) => {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch {
      return url;
    }
  };
  return (
    <div className="mt-8 border-t border-border pt-4">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-success">
        <ShieldCheck className="size-3.5" aria-hidden />
        Checked against trusted sources
      </p>
      <ul className="mt-2 space-y-1.5">
        {sources.map((s) => (
          <li key={s.url}>
            <a
              href={s.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-start gap-1.5 text-xs leading-snug text-muted hover:text-foreground"
            >
              <ExternalLink className="mt-px size-3 shrink-0 text-subtle group-hover:text-foreground" aria-hidden />
              <span className="min-w-0">
                <span className="font-medium text-foreground-2 group-hover:underline">{s.title}</span>
                <span className="text-subtle"> · {host(s.url)}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

type Phase = "read" | "quiz" | "result" | "teachback" | "boss" | "done";
type Result = { passed: boolean; status: string; xp: number; correct: number; total: number; misses: QuizQuestion[] };

const CHECKPOINT_SIZE = 3;

/** Draw a checkpoint: always includes a why/mechanism question; a retry rotates the mix where the pool allows. */
function drawCheckpoint(pool: QuizQuestion[], attempt: number): QuizQuestion[] {
  if (pool.length <= CHECKPOINT_SIZE) return [...pool].sort((a, b) => a.tier - b.tier);
  const rotated = pool.map((_, i) => pool[(i + attempt) % pool.length]);
  const why = rotated.find((q) => q.tier >= 2)!;
  const rest = rotated.filter((q) => q !== why).slice(0, CHECKPOINT_SIZE - 1);
  return [...rest, why].sort((a, b) => a.tier - b.tier);
}

export function LessonPlayer({
  topic,
  intro,
  sections: initialSections,
  boss,
  closeHref,
  label,
  doneLinks,
  lessonId,
  teachBack,
  gate: initialGate,
}: {
  topic: { id: string; slug: string; title: string; subjectName: string };
  lessonId: string;
  /** "Explain it back" gate: what to explain, and whether it has been passed before. */
  teachBack: { prompt: string; passed: boolean };
  /** The 24-hour check that turns "explained back" into "learned". */
  gate: { status: "none" | "pending" | "due" | "learned"; dueAt: Date | null };
  intro: string | null;
  sections: PlayerSection[];
  boss: QuizQuestion[];
  /** Where the close button goes (default: the topic page). */
  closeHref?: string;
  /** Text after "Part n of m" (default: the topic title). */
  label?: string;
  /** Buttons on the finish screen (default: review round + choose another topic). */
  doneLinks?: { href: string; label: string }[];
}) {
  const [sections, setSections] = useState(initialSections);
  const firstOpen = sections.findIndex((s) => s.status !== "passed");
  const [index, setIndex] = useState(firstOpen === -1 ? sections.length : firstOpen);
  const [teachBackPassed, setTeachBackPassed] = useState(teachBack.passed);
  const afterSections = (): Phase => (!teachBackPassed ? "teachback" : boss.length ? "boss" : "done");
  const [phase, setPhase] = useState<Phase>(firstOpen === -1 ? (teachBack.passed ? (boss.length ? "boss" : "done") : "teachback") : "read");
  const [tutorOpen, setTutorOpen] = useState(false);
  const [gate, setGate] = useState(initialGate);
  const [attempt, setAttempt] = useState(0);
  const [qIndex, setQIndex] = useState(0);
  const [answers, setAnswers] = useState<{ questionId: string; optionId: string; responseMs: number; correct: boolean }[]>([]);
  const [answered, setAnswered] = useState(false);
  const [combo, setCombo] = useState(0);
  const [sessionXp, setSessionXp] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const section = sections[index];
  /** The section the tutor talks about: the current one, or the last one once all are done. */
  const tutorSection = sections[Math.min(index, sections.length - 1)];
  const quiz = useMemo(() => (section ? drawCheckpoint(section.checkpoint, section.attempts + attempt) : []), [section, attempt]);
  const passedCount = sections.filter((s) => s.status === "passed").length;
  const progress = sections.length ? passedCount / sections.length : 1;

  const startQuiz = () => {
    setAnswers([]);
    setQIndex(0);
    setAnswered(false);
    setPhase("quiz");
  };

  const onAnswer = (q: QuizQuestion) => (optionId: string, correct: boolean, responseMs: number) => {
    setAnswered(true);
    setCombo((c) => (correct ? c + 1 : 0));
    setAnswers((a) => [...a, { questionId: q.id, optionId, responseMs, correct }]);
  };

  const next = () => {
    if (qIndex + 1 < quiz.length) {
      setQIndex(qIndex + 1);
      setAnswered(false);
      return;
    }
    // Last question answered: submit the checkpoint (the server re-grades and applies the gate).
    setError(null);
    startTransition(async () => {
      try {
        const res = await submitCheckpointAction({
          topicId: topic.id,
          sectionId: section.id,
          answers: answers.map(({ questionId, optionId, responseMs }) => ({ questionId, optionId, responseMs })),
        });
        const misses = quiz.filter((q) => res.results.some((r) => r.questionId === q.id && !r.correct));
        setSessionXp((x) => x + res.xp);
        setResult({ passed: res.status === "passed", status: res.status, xp: res.xp, correct: res.results.filter((r) => r.correct).length, total: res.results.length, misses });
        setSections((ss) => ss.map((s, i) => (i === index ? { ...s, status: res.status as PlayerSection["status"], attempts: res.attempts } : s)));
        if (res.gate && res.gate.status !== "none") setGate({ status: res.gate.status, dueAt: res.gate.dueAt ? new Date(res.gate.dueAt) : null });
        setPhase("result");
      } catch {
        setError("Couldn't save your answers. Check your connection and try again.");
      }
    });
  };

  const afterResult = () => {
    if (result?.passed) {
      const nextIdx = index + 1;
      if (nextIdx < sections.length) {
        setIndex(nextIdx);
        setAttempt(0);
        setPhase("read");
      } else {
        setIndex(sections.length);
        setPhase(afterSections());
      }
    } else {
      setAttempt((a) => a + 1);
      setPhase("read");
    }
    setResult(null);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      {/* Focus-mode header: close, progress, XP. */}
      <header className="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-2xl items-center gap-3 px-4">
          <Link
            href={closeHref ?? `/learn/topic/${topic.slug}`}
            aria-label="Close lesson"
            className="-ml-1.5 flex size-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-foreground"
          >
            <X className="size-5" aria-hidden />
          </Link>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label="Lesson progress">
            <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${Math.max(progress * 100, 3)}%` }} />
          </div>
          {tutorSection ? (
            <button
              type="button"
              onClick={() => setTutorOpen(true)}
              className="flex items-center gap-1 rounded-full bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary-soft-fg hover:bg-primary-soft/80"
            >
              <MessageCircleQuestion className="size-3.5" aria-hidden />
              Ask
            </button>
          ) : null}
          {combo >= 2 ? (
            <span className="flex items-center gap-1 text-xs font-semibold tabular-nums text-warning animate-fade-in">
              <Flame className="size-4" aria-hidden />×{combo}
            </span>
          ) : null}
          <span className="flex items-center gap-1 text-xs font-semibold tabular-nums text-primary">
            <Sparkles className="size-3.5" aria-hidden />
            {sessionXp} XP
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-32 pt-6 sm:pt-8">
        {phase === "read" && section ? (
          <article key={`${section.id}-${attempt}`} className="animate-fade-up">
            <p className="text-xs font-semibold uppercase tracking-[0.09em] text-primary">
              Part {index + 1} of {sections.length} · {label ?? topic.title}
            </p>
            {index === 0 && intro && attempt === 0 ? <p className="mt-3 text-[0.9375rem] leading-relaxed text-muted">{intro}</p> : null}
            <h1 className="mt-3 text-[1.5rem] font-semibold leading-tight tracking-[-0.02em]">{section.title}</h1>
            {attempt > 0 || section.attempts > 0 ? (
              <p className="mt-3 flex items-center gap-2 rounded-xl bg-accent-soft px-3.5 py-2.5 text-sm text-accent ring-1 ring-inset ring-accent/15">
                <RotateCcw className="size-4 shrink-0" aria-hidden />
                Let&apos;s look at it again. Focus on the parts you missed, then try a fresh check.
              </p>
            ) : null}
            {section.status === "stuck" || section.attempts >= 2 ? (
              <button
                type="button"
                onClick={() => setTutorOpen(true)}
                className="mt-4 flex w-full items-center gap-3 rounded-xl border border-primary/25 bg-primary-soft/50 px-4 py-3 text-left hover:bg-primary-soft"
              >
                <MessageCircleQuestion className="size-5 shrink-0 text-primary" aria-hidden />
                <span className="text-sm">
                  <span className="block font-semibold text-foreground">Stuck on this part?</span>
                  <span className="text-muted">The tutor knows which questions you missed and will explain it another way.</span>
                </span>
              </button>
            ) : null}
            <RichText text={section.bodyMd} className="mt-5" />
            <SlideConcerns concerns={section.concerns} />
            <FromYourSlides section={section} />
            <CheckedAgainst sources={section.sources} />
          </article>
        ) : null}

        {phase === "quiz" && quiz[qIndex] ? (
          <QuizCard
            key={`${quiz[qIndex].id}-${attempt}`}
            question={quiz[qIndex]}
            onAnswer={onAnswer(quiz[qIndex])}
            header={
              <span className="text-xs font-medium tabular-nums text-muted">
                Check {qIndex + 1} of {quiz.length}
              </span>
            }
          />
        ) : null}

        {phase === "result" && result ? <CheckpointResult result={result} sectionTitle={section?.title ?? ""} onAskTutor={() => setTutorOpen(true)} /> : null}

        {phase === "teachback" ? (
          <TeachBack
            lessonId={lessonId}
            title={label ?? topic.title}
            prompt={teachBack.prompt}
            onPassed={(xp, checkDueAt) => {
              setTeachBackPassed(true);
              if (checkDueAt) setGate({ status: "pending", dueAt: new Date(checkDueAt) });
              setSessionXp((x) => x + xp);
              setPhase(boss.length ? "boss" : "done");
              window.scrollTo({ top: 0 });
            }}
            onLater={() => {
              setPhase(boss.length ? "boss" : "done");
              window.scrollTo({ top: 0 });
            }}
            onAskTutor={() => setTutorOpen(true)}
          />
        ) : null}

        {phase === "boss" ? <BossRound boss={boss} topicTitle={topic.title} onDone={() => setPhase("done")} /> : null}

        {phase === "done" ? (
          <div className="flex flex-col items-center pt-10 text-center animate-fade-up">
            <div className="flex size-20 items-center justify-center rounded-full bg-primary-soft text-primary ring-8 ring-primary-soft/40">
              <Trophy className="size-9" aria-hidden />
            </div>
            <h1 className="mt-6 text-2xl font-semibold tracking-[-0.02em]">{gate.status === "learned" ? `${topic.title}: learned` : `${topic.title}: all parts done`}</h1>
            <p className="mt-2 max-w-sm text-[0.9375rem] leading-relaxed text-muted">
              Everything you answered is now in your review queue. It comes back just before you&apos;d forget it.
            </p>
            {teachBackPassed && gate.status === "due" ? (
              <Link
                href={`/check/${lessonId}`}
                className="mt-5 flex w-full max-w-xs items-center gap-3 rounded-xl border border-primary/25 bg-primary-soft/60 px-4 py-3 text-left"
              >
                <CalendarClock className="size-5 shrink-0 text-primary" aria-hidden />
                <span className="text-sm">
                  <span className="block font-semibold text-foreground">Your 24-hour check is ready</span>
                  <span className="text-muted">5 quick questions to mark it learned.</span>
                </span>
              </Link>
            ) : null}
            {teachBackPassed && gate.status === "pending" && gate.dueAt ? (
              <p className="mt-5 flex w-full max-w-xs items-center gap-3 rounded-xl bg-surface-2 px-4 py-3 text-left text-sm text-muted">
                <CalendarClock className="size-5 shrink-0 text-primary" aria-hidden />
                <span>
                  <span className="block font-semibold text-foreground">24-hour check booked</span>
                  Opens {new Intl.DateTimeFormat("en-GB", { weekday: "short", hour: "numeric", minute: "2-digit" }).format(gate.dueAt)}. If it still sticks then, it counts as learned.
                </span>
              </p>
            ) : null}
            {!teachBackPassed ? (
              <button
                type="button"
                onClick={() => setPhase("teachback")}
                className="mt-5 flex w-full max-w-xs items-center gap-3 rounded-xl border border-accent/25 bg-accent-soft px-4 py-3 text-left"
              >
                <MessageCircleQuestion className="size-5 shrink-0 text-accent" aria-hidden />
                <span className="text-sm">
                  <span className="block font-semibold text-foreground">One step left: explain it back</span>
                  <span className="text-muted">It only counts as learned once you can teach it.</span>
                </span>
              </button>
            ) : null}
            <div className="mt-8 flex w-full max-w-xs flex-col gap-2.5">
              {(doneLinks ?? [
                { href: "/round", label: "Start a review round" },
                { href: "/learn", label: "Choose another topic" },
              ]).map((l, i) => (
                <Button key={l.label} asChild size="lg" variant={i === 0 ? "primary" : "secondary"}>
                  <Link href={l.href}>{l.label}</Link>
                </Button>
              ))}
            </div>
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="mt-4 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
            {error}
          </p>
        ) : null}
      </main>

      {/* Thumb-zone action bar */}
      {phase === "read" || phase === "quiz" || phase === "result" ? (
        <footer className="pb-safe fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/90 backdrop-blur-xl">
          <div className="mx-auto max-w-2xl px-4 py-3">
            {phase === "read" ? (
              <Button size="lg" className="w-full" onClick={startQuiz}>
                <Check aria-hidden />
                I&apos;ve got it: check me
              </Button>
            ) : null}
            {phase === "quiz" ? (
              <Button size="lg" className="w-full" onClick={next} disabled={!answered || pending}>
                {pending ? "Saving…" : qIndex + 1 < quiz.length ? "Next" : "Finish check"}
                {!pending ? <ArrowRight aria-hidden /> : null}
              </Button>
            ) : null}
            {phase === "result" && result ? (
              <Button size="lg" className="w-full" onClick={afterResult}>
                {result.passed ? (index + 1 < sections.length ? "Unlock next part" : "Finish lesson") : "Review this part again"}
                <ArrowRight aria-hidden />
              </Button>
            ) : null}
          </div>
        </footer>
      ) : null}

      {tutorOpen && tutorSection ? (
        <TutorSheet sectionId={tutorSection.id} sectionTitle={tutorSection.title} stuck={tutorSection.status === "stuck" || tutorSection.attempts >= 2} onClose={() => setTutorOpen(false)} />
      ) : null}
    </div>
  );
}

function CheckpointResult({ result, sectionTitle, onAskTutor }: { result: Result; sectionTitle: string; onAskTutor: () => void }) {
  if (result.passed) {
    return (
      <div className="flex flex-col items-center pt-8 text-center animate-fade-up">
        <div className="flex size-20 items-center justify-center rounded-full bg-success text-white shadow-lg ring-8 ring-success-soft">
          <Check className="size-10" strokeWidth={3} aria-hidden />
        </div>
        <h1 className="mt-6 text-2xl font-semibold tracking-[-0.02em]">Part unlocked</h1>
        <p className="mt-2 text-[0.9375rem] text-muted">
          {result.correct}/{result.total} on “{sectionTitle}”
        </p>
        {result.xp > 0 ? (
          <p className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-4 py-2 text-sm font-semibold text-primary-soft-fg">
            <Sparkles className="size-4" aria-hidden />+{result.xp} XP
          </p>
        ) : null}
      </div>
    );
  }
  return (
    <div className="animate-fade-up pt-4">
      <div className="flex items-center gap-3">
        <div className="flex size-11 items-center justify-center rounded-full bg-accent-soft text-accent">
          <BookOpen className="size-5" aria-hidden />
        </div>
        <div>
          <h1 className="text-xl font-semibold tracking-[-0.02em]">Nearly there</h1>
          <p className="text-sm text-muted">
            {result.correct}/{result.total} correct. Every answer must be right to unlock the next part.
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onAskTutor}
        className="mt-4 flex w-full items-center gap-3 rounded-xl border border-primary/25 bg-primary-soft/50 px-4 py-3 text-left hover:bg-primary-soft"
      >
        <MessageCircleQuestion className="size-5 shrink-0 text-primary" aria-hidden />
        <span className="text-sm">
          <span className="block font-semibold text-foreground">{result.status === "stuck" ? "This part is proving tricky" : "Not sure why?"}</span>
          <span className="text-muted">Ask the tutor: it knows what you missed and will explain it another way.</span>
        </span>
      </button>
      <h2 className="mt-6 text-sm font-semibold">What to focus on</h2>
      <ul className="mt-3 space-y-3">
        {result.misses.map((q) => (
          <li key={q.id} className="rounded-xl border border-border bg-surface p-4 shadow-xs">
            <p className="text-sm font-medium">{q.stem}</p>
            <p className="mt-2 text-sm leading-relaxed text-muted">{q.explanation}</p>
          </li>
        ))}
      </ul>
      <p className="mt-4 flex items-center gap-1.5 text-xs text-muted">
        <Lock className="size-3.5" aria-hidden />
        No XP lost. You&apos;ll get a fresh mix of questions next time.
      </p>
    </div>
  );
}

function BossRound({ boss, topicTitle, onDone }: { boss: QuizQuestion[]; topicTitle: string; onDone: () => void }) {
  const [i, setI] = useState(0);
  const [answered, setAnswered] = useState(false);
  const q = boss[i];
  return (
    <div>
      <div className="mb-6 rounded-xl bg-brand-navy p-4 text-white ring-1 ring-white/5">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.09em] text-[#5fd8cb]">
          <Trophy className="size-4" aria-hidden />
          Boss round
        </p>
        <p className="mt-1 text-sm text-white/80">Put all of {topicTitle} together on a real-style case.</p>
      </div>
      <QuizCard key={q.id} question={q} onAnswer={() => setAnswered(true)} />
      <div className={cn("mt-6", !answered && "invisible")}>
        <Button
          size="lg"
          className="w-full"
          onClick={() => {
            if (i + 1 < boss.length) {
              setI(i + 1);
              setAnswered(false);
            } else onDone();
          }}
        >
          {i + 1 < boss.length ? "Next case" : "Finish"}
          <ArrowRight aria-hidden />
        </Button>
      </div>
    </div>
  );
}
