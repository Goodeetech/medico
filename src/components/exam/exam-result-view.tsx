import Link from "next/link";
import { Check, ChevronDown, Lightbulb, X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/primitives";
import { ProgressRing } from "@/components/ui/progress-ring";
import { cn } from "@/lib/utils";
import type { getExamResult } from "@/server/repos/weekly-exam";

export type ExamResultData = NonNullable<Awaited<ReturnType<typeof getExamResult>>>;

const verdict = (s: number) => (s >= 0.8 ? "Excellent" : s >= 0.7 ? "Strong pass" : s >= 0.5 ? "Pass" : "Below pass mark");

/** Marked weekly exam: score, topics weakest first, then every question with its explanation. */
export function ExamResultView({ r }: { r: ExamResultData }) {
  const wrong = r.questions.filter((q) => q.options.find((o) => o.id === q.chosen)?.isCorrect !== true);

  return (
    <div className="mx-auto max-w-2xl px-4 pb-16">
      <header className="flex h-14 items-center gap-3">
        <Link href="/review" aria-label="Close" className="-ml-1.5 flex size-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2">
          <X className="size-5" aria-hidden />
        </Link>
        <p className="text-sm font-semibold">Weekly exam</p>
      </header>

      <Card className="flex items-center gap-5">
        <ProgressRing value={r.score} size={88} stroke={8} label={verdict(r.score)} sublabel={`${r.correct}/${r.total} correct · ${r.minutesUsed} min`} />
      </Card>

      <section className="mt-6">
        <h2 className="mb-1 text-[0.9375rem] font-semibold">By topic</h2>
        <p className="mb-3 text-xs text-muted">Weakest first. These are the topics to review this week.</p>
        <Card>
          <ul className="space-y-3">
            {r.breakdown.map((b) => (
              <li key={b.topic}>
                <div className="flex items-center gap-2 text-sm">
                  <span className="min-w-0 flex-1 truncate">{b.topic}</span>
                  <span className="shrink-0 font-semibold tabular-nums">
                    {b.correct}/{b.total}
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-primary-soft" aria-hidden>
                  <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(2, Math.round((b.correct / b.total) * 100))}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </section>

      <section className="mt-6">
        <h2 className="mb-3 text-[0.9375rem] font-semibold">
          {wrong.length ? `Questions to learn from (${wrong.length})` : "Every question, with explanations"}
        </h2>
        <div className="space-y-2.5">
          {[...wrong, ...r.questions.filter((q) => !wrong.includes(q))].map((q) => {
            const right = q.options.find((o) => o.isCorrect);
            const ok = q.chosen === right?.id;
            return (
              <details key={q.id} className="group rounded-card border border-border bg-surface shadow-xs" open={!ok && wrong.length <= 6}>
                <summary className="flex cursor-pointer list-none items-start gap-3 p-4 [&::-webkit-details-marker]:hidden">
                  <span className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full", ok ? "bg-success text-white" : "bg-danger text-white")}>
                    {ok ? <Check className="size-3" strokeWidth={3} aria-hidden /> : <X className="size-3" strokeWidth={3} aria-hidden />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium leading-snug">{q.stem}</span>
                    <span className="mt-0.5 block text-xs text-muted">{q.topic}</span>
                  </span>
                  <ChevronDown className="mt-0.5 size-4 shrink-0 text-subtle transition-transform group-open:rotate-180" aria-hidden />
                </summary>
                <div className="space-y-2 border-t border-border px-4 pb-4 pt-3 text-sm">
                  {!ok ? (
                    <p className="text-foreground-2">
                      <span className="font-semibold text-danger">Your answer:</span> {q.options.find((o) => o.id === q.chosen)?.text ?? "Not answered"}
                    </p>
                  ) : null}
                  <p className="text-foreground-2">
                    <span className="font-semibold text-success">Correct:</span> {right?.text}
                  </p>
                  <p className="flex gap-2 pt-1 leading-relaxed text-muted">
                    <Lightbulb className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
                    <span>{q.explanation}</span>
                  </p>
                </div>
              </details>
            );
          })}
        </div>
      </section>

      <div className="mt-8 grid grid-cols-2 gap-2.5">
        <Link href="/round" className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "w-full")}>
          Review round
        </Link>
        <Link href="/" className={cn(buttonVariants({ size: "lg" }), "w-full")}>
          Done
        </Link>
      </div>
    </div>
  );
}
