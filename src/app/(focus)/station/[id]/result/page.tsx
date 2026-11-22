import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { AlertTriangle, Check, RotateCcw, X } from "lucide-react";
import { startStationAction } from "@/app/(focus)/station/actions";
import { RichText } from "@/components/learning/rich-text";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/primitives";
import { ProgressRing } from "@/components/ui/progress-ring";
import { cn } from "@/lib/utils";
import { getCurrentUser } from "@/server/auth";
import { getAttemptResult } from "@/server/repos/osce";

export const metadata: Metadata = { title: "OSCE feedback" };

const RATING = ["", "Clear fail", "Borderline fail", "Borderline pass", "Clear pass", "Excellent"];

export default function OsceResultPage({ params }: PageProps<"/station/[id]/result">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-2xl px-4 pt-20">
          <div className="h-60 animate-pulse rounded-card bg-surface-3" />
        </div>
      }
    >
      <Result params={params} />
    </Suspense>
  );
}

async function Result({ params }: { params: PageProps<"/station/[id]/result">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const user = await getCurrentUser();
  const r = await getAttemptResult(user.id, id).catch(() => undefined);
  if (r === undefined) notFound();
  if (r === null) redirect(`/station/${id}`);
  const done = r.steps.filter((s) => s.done).length;

  return (
    <div className="mx-auto max-w-2xl px-4 pb-16">
      <header className="flex h-14 items-center gap-3">
        <Link href="/osce" aria-label="Back to stations" className="-ml-1.5 flex size-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2">
          <X className="size-5" aria-hidden />
        </Link>
        <p className="truncate text-sm font-semibold">{r.title}</p>
      </header>

      <Card className="flex items-center gap-5">
        <ProgressRing value={r.score} size={88} stroke={8} label={RATING[r.globalRating]} sublabel={`${done}/${r.steps.length} steps · order ${Math.round(r.sequence * 100)}%`} />
      </Card>

      {r.examiner ? <p className="mt-4 text-[0.9375rem] leading-relaxed text-foreground-2">{r.examiner.comment}</p> : null}

      {r.missedCritical.length ? (
        <Card className="mt-4 border-danger/30 bg-danger-soft">
          <p className="flex items-center gap-2 text-sm font-semibold text-danger">
            <AlertTriangle className="size-4" aria-hidden />
            Critical steps missed (score capped at 50%)
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-foreground-2">
            {r.missedCritical.map((d) => (
              <li key={d} className="first-letter:uppercase">
                {d}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <section className="mt-6">
        <h2 className="mb-1 text-[0.9375rem] font-semibold">Checklist in the ideal order</h2>
        <p className="mb-3 text-xs text-muted">The number on the right is when you did each step.</p>
        <Card className="p-0">
          <ol className="divide-y divide-border">
            {r.steps.map((s, i) => (
              <li key={s.label} className="flex items-center gap-3 px-4 py-2.5">
                <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full", s.done ? "bg-success text-white" : "bg-surface-3 text-muted")}>
                  {s.done ? <Check className="size-3" strokeWidth={3} aria-hidden /> : <X className="size-3" aria-hidden />}
                </span>
                <span className="min-w-0 flex-1 text-sm">
                  <span className="mr-1.5 text-xs tabular-nums text-subtle">{i + 1}.</span>
                  {s.label.charAt(0).toUpperCase() + s.label.slice(1)}
                  {s.critical ? <span className="ml-1.5 text-[0.6875rem] font-semibold uppercase text-danger">critical</span> : null}
                </span>
                <span className="w-6 shrink-0 text-right text-xs tabular-nums text-muted">{s.yourPosition ?? "–"}</span>
              </li>
            ))}
          </ol>
        </Card>
      </section>

      <section className="mt-6">
        <h2 className="mb-3 text-[0.9375rem] font-semibold">Examiner questions</h2>
        <div className="space-y-2.5">
          {r.questions.map((q) => (
            <Card key={q.question}>
              <p className="flex items-start gap-2 text-sm font-semibold">
                <span className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full", q.awarded ? "bg-success text-white" : "bg-surface-3 text-muted")}>
                  {q.awarded ? <Check className="size-3" strokeWidth={3} aria-hidden /> : <X className="size-3" aria-hidden />}
                </span>
                {q.question}
              </p>
              <p className="mt-2 text-sm text-foreground-2">{q.answer || <span className="italic text-muted">No answer</span>}</p>
              <p className="mt-2 text-xs leading-relaxed text-muted">
                <span className="font-semibold">Expected:</span> {q.criterion}
              </p>
            </Card>
          ))}
        </div>
      </section>

      {r.examiner ? (
        <section className="mt-6 grid gap-3 sm:grid-cols-2">
          <Card>
            <h3 className="text-sm font-semibold text-success">What went well</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-foreground-2">
              {r.examiner.wentWell.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </Card>
          <Card>
            <h3 className="text-sm font-semibold text-warning">Improve next time</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-foreground-2">
              {r.examiner.improve.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </Card>
        </section>
      ) : null}

      <section className="mt-6">
        <h2 className="mb-3 text-[0.9375rem] font-semibold">Findings and ideal sequence</h2>
        <Card>
          <p className="text-sm leading-relaxed">{r.answerKey}</p>
          <RichText text={r.idealSequence} className="mt-4 text-sm" />
        </Card>
      </section>

      <div className="mt-8 grid grid-cols-2 gap-2.5">
        <form action={startStationAction}>
          <input type="hidden" name="slug" value={r.slug} />
          <Button type="submit" variant="secondary" size="lg" className="w-full">
            <RotateCcw aria-hidden />
            Try again
          </Button>
        </form>
        <Link href="/osce" className={cn(buttonVariants({ size: "lg" }), "w-full")}>
          More stations
        </Link>
      </div>
    </div>
  );
}
