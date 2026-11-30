import Link from "next/link";
import { ArrowRight, ClipboardCheck, Lock, Timer } from "lucide-react";
import { Card } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import type { WeeklyExamStatus } from "@/server/repos/weekly-exam";

const dayFmt = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });

/** Weekly exam entry point (Review tab always; Home only when there is something to do). */
export function WeeklyExamCard({ status, compact = false }: { status: WeeklyExamStatus; compact?: boolean }) {
  const content = (() => {
    switch (status.state) {
      case "locked":
        return {
          href: "/learn",
          icon: <Lock />,
          title: "Weekly exam",
          body: `Unlocks once you've studied ${status.needed} questions (${status.studied} so far). Finish a lesson or two first.`,
          cta: "Go to lessons",
          tone: "muted" as const,
        };
      case "available":
        return {
          href: "/exam",
          icon: <ClipboardCheck />,
          title: "This week's exam is ready",
          body: `${status.size} mixed questions from everything you've studied · ${status.minutes} minutes · answers at the end.`,
          cta: "Start the exam",
          tone: "primary" as const,
        };
      case "in_progress":
        return {
          href: `/exam/${status.examId}`,
          icon: <Timer />,
          title: "Weekly exam in progress",
          body: `${Math.ceil(status.secondsLeft / 60)} minutes left. Your answers are saved.`,
          cta: "Continue",
          tone: "warning" as const,
        };
      case "done":
        return {
          href: `/exam/${status.examId}/result`,
          icon: <ClipboardCheck />,
          title: `This week: ${Math.round(status.score * 100)}% (${status.correct}/${status.total})`,
          body: `Next exam opens ${dayFmt.format(new Date(`${status.nextWeek}T00:00:00Z`))}.`,
          cta: "See your marks",
          tone: "muted" as const,
        };
    }
  })();

  return (
    <Link href={content.href} className="block">
      <Card className={cn("flex items-center gap-3.5 transition-colors hover:border-border-strong", compact ? "p-4" : "p-4 sm:p-5")}>
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-xl [&_svg]:size-5",
            content.tone === "primary" && "bg-primary text-primary-foreground",
            content.tone === "warning" && "bg-warning-soft text-warning",
            content.tone === "muted" && "bg-surface-2 text-muted",
          )}
          aria-hidden
        >
          {content.icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[0.9375rem] font-semibold leading-snug">{content.title}</span>
          <span className="mt-0.5 block text-xs leading-snug text-muted">{content.body}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-primary">
          <span className="hidden sm:inline">{content.cta}</span>
          <ArrowRight className="size-4" aria-hidden />
        </span>
      </Card>
    </Link>
  );
}
