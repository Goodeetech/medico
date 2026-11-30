import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, CheckCircle2, Repeat, Zap } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, IconTile, PageHeader, Skeleton } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { getCurrentUser } from "@/server/auth";
import { WeeklyExamCard } from "@/components/exam/weekly-exam-card";
import { countDue, getLearnerStats } from "@/server/repos/learning";
import { getWeeklyExamStatus } from "@/server/repos/weekly-exam";

export const metadata: Metadata = { title: "Review" };

export default function ReviewPage() {
  return (
    <>
      <PageHeader eyebrow="Spaced repetition" title="Review" subtitle="Only what you're about to forget, at the moment it's most worth reviewing." />
      <Suspense fallback={<Skeleton className="h-56" />}>
        <ReviewContent />
      </Suspense>
    </>
  );
}

async function ReviewContent() {
  const user = await getCurrentUser();
  const [due, stats, exam] = await Promise.all([countDue(user.id), getLearnerStats(user.id), getWeeklyExamStatus(user.id)]);

  return (
    <div className="animate-fade-up space-y-4">
      {due > 0 ? (
        <Card className="relative overflow-hidden p-5 sm:p-7">
          <div aria-hidden className="absolute inset-x-0 top-0 h-32 bg-[radial-gradient(60%_100%_at_15%_0%,var(--accent-soft),transparent)]" />
          <div className="relative flex items-center gap-4">
            <IconTile size="lg" tone="accent">
              <Repeat />
            </IconTile>
            <div>
              <p className="text-3xl font-semibold leading-none tracking-[-0.03em] tabular-nums">{due}</p>
              <p className="mt-1 text-sm text-muted">{due === 1 ? "card due now" : "cards due now"}</p>
            </div>
          </div>
          <p className="relative mt-4 max-w-lg text-sm leading-relaxed text-muted">
            These are the facts and questions you&apos;re most likely to forget next. Recalling them now, before they fade,
            is what makes them stick for the exam.
          </p>
          <div className="relative mt-5 grid grid-cols-2 gap-2.5 sm:flex">
            <Link href="/round?size=5" className={cn(buttonVariants({ size: "lg", variant: "secondary" }))}>
              <Zap aria-hidden />
              Rapid 5
            </Link>
            <Link href="/round" className={cn(buttonVariants({ size: "lg" }))}>
              Review all
              <ArrowRight aria-hidden />
            </Link>
          </div>
        </Card>
      ) : (
        <Card className="flex items-center gap-4 p-5 sm:p-7">
          <IconTile size="lg" tone="success">
            <CheckCircle2 />
          </IconTile>
          <div className="min-w-0">
            <h2 className="text-[0.9375rem] font-semibold">You&apos;re all caught up</h2>
            <p className="mt-0.5 text-sm text-muted">
              Nothing is due. Learn a new part of a topic and its questions will come back here on schedule.
            </p>
          </div>
        </Card>
      )}
      <WeeklyExamCard status={exam} />
      <div className="grid grid-cols-2 gap-3">
        <Card>
          <p className="text-2xl font-semibold tabular-nums">{stats.streak}</p>
          <p className="text-xs text-muted">day streak{stats.freezes > 0 ? ` · ${stats.freezes} freeze${stats.freezes > 1 ? "s" : ""} saved` : ""}</p>
        </Card>
        <Card>
          <p className="text-2xl font-semibold tabular-nums">{stats.totalXp.toLocaleString("en-GB")}</p>
          <p className="text-xs text-muted">XP · {stats.level.name}</p>
        </Card>
      </div>
      <Link href="/learn" className="flex items-center justify-between rounded-card border border-border bg-surface px-4 py-3.5 text-sm font-medium shadow-xs transition-colors hover:bg-surface-2 active:bg-surface-2">
        Learn something new
        <ArrowRight className="size-4 text-subtle" aria-hidden />
      </Link>
    </div>
  );
}
