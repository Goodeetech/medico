import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { AlertTriangle, Check, RotateCcw, X } from "lucide-react";
import { startCaseAction } from "@/app/(focus)/case/actions";
import { RichText } from "@/components/learning/rich-text";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/primitives";
import { ProgressRing } from "@/components/ui/progress-ring";
import { cn } from "@/lib/utils";
import { getCurrentUser } from "@/server/auth";
import { getEncounterResult } from "@/server/repos/clinical";

export const metadata: Metadata = { title: "Case feedback" };

const DOMAIN_LABEL: Record<string, string> = {
  history: "History",
  communication: "Communication",
  red_flags: "Red flags",
  examination: "Examination",
  investigations: "Investigations",
  interpretation: "Interpretation",
  differential: "Differential",
  management: "Management",
  safety: "Patient safety",
  professionalism: "Professionalism",
};

export default function ResultPage({ params }: PageProps<"/case/[id]/result">) {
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

async function Result({ params }: { params: PageProps<"/case/[id]/result">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const user = await getCurrentUser();
  const r = await getEncounterResult(user.id, id).catch(() => undefined);
  if (r === undefined) notFound();
  if (r === null) redirect(`/case/${id}`);

  return (
    <div className="mx-auto max-w-2xl px-4 pb-16">
      <header className="flex h-14 items-center gap-3">
        <Link href="/clinical" aria-label="Back to cases" className="-ml-1.5 flex size-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2">
          <X className="size-5" aria-hidden />
        </Link>
        <p className="truncate text-sm font-semibold">{r.caseTitle}</p>
      </header>

      <Card className="flex items-center gap-5">
        <ProgressRing value={r.score} size={88} stroke={8} label="Case score" sublabel={r.durationMin ? `${r.durationMin} min` : undefined} />
      </Card>

      {r.judge ? <p className="mt-4 text-[0.9375rem] leading-relaxed text-foreground-2">{r.judge.summary}</p> : null}

      {r.dangerous.length ? (
        <Card className="mt-4 border-danger/30 bg-danger-soft">
          <p className="flex items-center gap-2 text-sm font-semibold text-danger">
            <AlertTriangle className="size-4" aria-hidden />
            Dangerous omissions (score capped at 50%)
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-foreground-2">
            {r.dangerous.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </Card>
      ) : null}

      <section className="mt-6">
        <h2 className="mb-3 text-[0.9375rem] font-semibold">By domain</h2>
        <Card className="space-y-3">
          {r.domains.map((d) => (
            <div key={d.domain}>
              <div className="flex justify-between text-xs">
                <span className="font-medium">{DOMAIN_LABEL[d.domain] ?? d.domain}</span>
                <span className="tabular-nums text-muted">{Math.round(d.pct * 100)}%</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-3">
                <div
                  className={cn("h-full rounded-full", d.pct >= 0.7 ? "bg-success" : d.pct >= 0.4 ? "bg-warning" : "bg-danger")}
                  style={{ width: `${Math.round(d.pct * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </Card>
      </section>

      {r.missedQuestions.length ? (
        <section className="mt-6">
          <h2 className="mb-3 text-[0.9375rem] font-semibold">Questions you didn&apos;t ask, and why they matter</h2>
          <ul className="space-y-2.5">
            {r.missedQuestions.map((q) => (
              <li key={q.label} className="rounded-xl border border-border bg-surface p-4 shadow-xs">
                <p className="text-sm font-semibold first-letter:uppercase">
                  {q.label}
                  {q.redFlag ? <span className="ml-2 rounded-md bg-danger-soft px-1.5 py-0.5 text-[0.6875rem] font-semibold text-danger">Red flag</span> : null}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-muted">{q.why}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {r.judge ? (
        <section className="mt-6 grid gap-3 sm:grid-cols-2">
          <Card>
            <h3 className="text-sm font-semibold text-success">What went well</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-foreground-2">
              {r.judge.wentWell.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </Card>
          <Card>
            <h3 className="text-sm font-semibold text-warning">Improve next time</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-foreground-2">
              {r.judge.improve.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </Card>
        </section>
      ) : null}

      <section className="mt-6">
        <h2 className="mb-3 text-[0.9375rem] font-semibold">Marking checklist</h2>
        <Card className="p-0">
          <ul className="divide-y divide-border">
            {r.items.map((i) => (
              <li key={i.text} className="flex items-start gap-3 px-4 py-3">
                <span className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full", i.awarded ? "bg-success text-white" : "bg-surface-3 text-muted")}>
                  {i.awarded ? <Check className="size-3" strokeWidth={3} aria-hidden /> : <X className="size-3" aria-hidden />}
                </span>
                <div className="min-w-0">
                  <p className="text-sm">
                    {i.text}
                    {i.critical ? <span className="ml-1.5 text-[0.6875rem] font-semibold uppercase text-danger">critical</span> : null}
                  </p>
                  {i.evidence ? <p className="mt-0.5 text-xs italic text-muted">“{i.evidence}”</p> : null}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </section>

      <section className="mt-6">
        <h2 className="mb-3 text-[0.9375rem] font-semibold">The answer</h2>
        <Card>
          <p className="text-sm">
            <span className="font-semibold">Diagnosis:</span> {r.answers.diagnosis}
          </p>
          <p className="mt-2 text-sm text-muted">
            <span className="font-semibold text-foreground">Differentials:</span> {r.answers.differentials.join("; ")}
          </p>
          <h3 className="mt-4 text-sm font-semibold">Ideal approach</h3>
          <RichText text={r.answers.idealApproach} className="mt-2 text-sm" />
          <p className="mt-4 text-xs text-muted">Fictional educational case. Doses follow the Nigerian Standard Treatment Guidelines, BNF or hospital protocol.</p>
        </Card>
      </section>

      <div className="mt-8 grid grid-cols-2 gap-2.5">
        <form action={startCaseAction}>
          <input type="hidden" name="slug" value={r.caseSlug} />
          <input type="hidden" name="mode" value="learning" />
          <Button type="submit" variant="secondary" size="lg" className="w-full">
            <RotateCcw aria-hidden />
            Repeat case
          </Button>
        </form>
        <Link href="/clinical" className={cn(buttonVariants({ size: "lg" }), "w-full")}>
          More cases
        </Link>
      </div>
    </div>
  );
}
