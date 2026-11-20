import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Brain,
  CalendarClock,
  Check,
  ChevronRight,
  Clock3,
  Flame,
  History,
  Layers,
  Repeat,
  Sparkles,
  Stethoscope,
  Target,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, Eyebrow, IconTile, Meter } from "@/components/ui/primitives";
import { ProgressRing } from "@/components/ui/progress-ring";
import { cn } from "@/lib/utils";

export type HomeViewProps = {
  dateLabel: string;
  greeting: string;
  firstName?: string;
  dailyGoalMinutes: number;
  steps: { key: string; label: string; done: boolean }[];
  current: { postingName: string; subjectName: string; progress: number | null }[];
  exam: { title: string; dateLabel: string; subjectName: string | null; daysLeft: number } | null;
  /** Live learning state (absent only in design previews of a brand-new account). */
  learner?: { streak: number; totalXp: number; levelName: string; levelProgress: number; dueCount: number; todayDone: boolean };
  lessons?: { slug: string; title: string; subjectName: string; total: number; passed: number }[];
};

/** The shape every daily session follows. Structure only — no learner data. */
const SESSION_FLOW = [
  { label: "Recall", Icon: History },
  { label: "Review", Icon: Repeat },
  { label: "Learn", Icon: BookOpen },
  { label: "Apply", Icon: Stethoscope },
  { label: "Consolidate", Icon: Layers },
];

export function HomeView({ dateLabel, greeting, firstName, dailyGoalMinutes, steps, current, exam, learner, lessons = [] }: HomeViewProps) {
  const doneCount = steps.filter((s) => s.done).length;
  const setupDone = doneCount === steps.length;
  const focus = current.map((p) => p.postingName).join(" & ");

  return (
    <div className="animate-fade-up space-y-5 sm:space-y-8">
      <header className="flex items-end justify-between gap-3">
        <div>
          <Eyebrow>{dateLabel}</Eyebrow>
          <h1 className="mt-1.5 text-2xl font-semibold leading-tight tracking-[-0.025em] sm:mt-2 sm:text-[1.625rem] md:text-[1.875rem]">
            {greeting}
            {firstName ? `, ${firstName}` : ""}
          </h1>
        </div>
        <div className="hidden items-center gap-2 text-[0.8125rem] text-muted sm:flex">
          <Clock3 className="size-4 text-subtle" aria-hidden />
          <span>
            Daily goal <span className="font-medium text-foreground tabular-nums">{dailyGoalMinutes} min</span>
          </span>
        </div>
      </header>

      <div className="grid gap-4 sm:gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-4 sm:space-y-6">
          {learner ? <StatsStrip learner={learner} /> : null}
          <SessionHero focus={focus} minutes={dailyGoalMinutes} setupDone={setupDone} dueCount={learner?.dueCount ?? 0} nextLesson={lessons.find((l) => l.passed < l.total) ?? null} />
          {/* Phones/tablets: compact two-up stats right under the hero. */}
          <QuickStats exam={exam} current={current} />
          {lessons.length > 0 ? <ReadyToLearn lessons={lessons} /> : null}
          {!setupDone ? <SetupCard steps={steps} doneCount={doneCount} /> : null}
          <YesterdayCard />
        </div>

        <aside className="min-w-0 space-y-4 sm:space-y-6" aria-label="Overview">
          <div className="hidden space-y-6 xl:block">
            <ExamCard exam={exam} />
            <PostingsCard current={current} />
          </div>
          <ProgressCard />
        </aside>
      </div>
    </div>
  );
}

function SessionHero({
  focus,
  minutes,
  setupDone,
  dueCount,
  nextLesson,
}: {
  focus: string;
  minutes: number;
  setupDone: boolean;
  dueCount: number;
  nextLesson: { slug: string; title: string } | null;
}) {
  return (
    <section
      aria-labelledby="today-title"
      className="relative isolate overflow-hidden rounded-[1.25rem] bg-brand-navy p-5 text-white shadow-md ring-1 ring-white/5 sm:p-8"
    >
      {/* Brand surface: deep gradient, faint grid, ECG trace. Decorative only. */}
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(120%_90%_at_100%_0%,#0f4f57_0%,transparent_55%),linear-gradient(160deg,#0b1b33_0%,#0a2234_60%,#0a2a33_100%)]" />
      <div aria-hidden className="bg-grid absolute inset-0 -z-10 [mask-image:linear-gradient(to_left,black,transparent_75%)]" />
      <svg
        aria-hidden
        viewBox="0 0 600 120"
        preserveAspectRatio="none"
        className="absolute inset-x-0 top-6 -z-10 h-20 w-full text-[#2ec4b6] opacity-25 [mask-image:linear-gradient(to_right,transparent_45%,black_85%)]"
      >
        <path
          d="M0 70h170l14-26 16 52 20-92 22 108 16-42h120l12-18 14 30 12-12h174"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex h-6 items-center gap-1.5 rounded-md bg-white/10 px-2 text-xs font-medium text-white/90 ring-1 ring-inset ring-white/10">
          <span aria-hidden className="size-1.5 rounded-full bg-[#2ec4b6]" />
          Today&apos;s session
        </span>
        <span className="inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-white/60">
          <Clock3 className="size-3.5" aria-hidden />
          Sized to {minutes} min
        </span>
      </div>

      <h2 id="today-title" className="mt-3.5 max-w-xl text-xl font-semibold leading-snug tracking-[-0.02em] sm:mt-4 sm:text-2xl">
        {focus ? `Focus: ${focus}` : "Your study plan starts here"}
      </h2>
      <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-white/70 sm:mt-2 sm:text-[0.9375rem]">
        {dueCount > 0 ? (
          <>
            <span className="font-medium text-white">
              {dueCount} {dueCount === 1 ? "card is" : "cards are"} due.
            </span>{" "}
            Clear them first: a 2-minute rapid round locks in what you learned before it fades.
          </>
        ) : nextLesson ? (
          <>
            Nothing due right now. Keep going with <span className="font-medium text-white">{nextLesson.title}</span>, one
            short part at a time.
          </>
        ) : (
          <>Recall, review, new learning and a clinical case, sized to the time you have.</>
        )}
      </p>

      <ol
        className="-mx-5 mt-5 flex items-center gap-1.5 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:mt-6 sm:flex-wrap sm:gap-y-2 sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden"
        aria-label="Session structure"
      >
        {SESSION_FLOW.map(({ label, Icon }, i) => (
          <li key={label} className="flex shrink-0 items-center gap-1.5">
            <span className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/[0.06] px-2.5 text-[0.8125rem] text-white/80 ring-1 ring-inset ring-white/10">
              <Icon className="size-3.5 text-[#5fd8cb]" aria-hidden />
              {label}
            </span>
            {i < SESSION_FLOW.length - 1 ? (
              <span aria-hidden className="h-px w-2 bg-white/20 sm:w-2.5" />
            ) : null}
          </li>
        ))}
      </ol>

      <div className="mt-5 grid grid-cols-2 gap-2.5 sm:mt-7 sm:flex sm:flex-wrap">
        <Button asChild variant="inverse" className={setupDone ? "col-span-2 sm:col-auto" : undefined}>
          {dueCount > 0 ? (
            <Link href="/round?size=5">
              <Zap aria-hidden />
              Rapid round
            </Link>
          ) : nextLesson ? (
            <Link href={`/study/${nextLesson.slug}`}>
              <BookOpen aria-hidden />
              Continue
            </Link>
          ) : (
            <Link href="/learn">
              <BookOpen aria-hidden />
              <span className="sm:hidden">Curriculum</span>
              <span className="hidden sm:inline">Browse curriculum</span>
            </Link>
          )}
        </Button>
        {!setupDone ? (
          <Button asChild variant="inverse-ghost" className="ring-1 ring-inset ring-white/15 sm:ring-0">
            <Link href="/settings">
              Finish setup
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        ) : null}
      </div>
    </section>
  );
}

export function SetupCard({ steps, doneCount }: { steps: HomeViewProps["steps"]; doneCount: number }) {
  return (
    <Card className="p-0">
      <div className="flex items-center justify-between gap-4 px-4 pb-4 pt-4 sm:px-5 sm:pt-5">
        <CardHeader
          icon={<Target />}
          title="Set up your plan"
          description="Your postings and exam dates decide what MEDICO prioritises."
        />
        <span className="shrink-0 text-[0.8125rem] font-medium tabular-nums text-muted">
          {doneCount}/{steps.length}
        </span>
      </div>
      <div className="px-4 sm:px-5">
        <Meter value={doneCount / steps.length} />
      </div>
      <ul className="mt-3 divide-y divide-border border-t border-border">
        {steps.map((s) => (
          <li key={s.key}>
            <Link
              href="/settings"
              className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2/60 sm:px-5 sm:py-3.5"
            >
              <span
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-full ring-1 ring-inset",
                  s.done ? "bg-primary text-primary-foreground ring-transparent" : "ring-border-strong",
                )}
              >
                {s.done ? <Check className="size-3" strokeWidth={3} aria-label="Done" /> : <span className="sr-only">To do</span>}
              </span>
              <span className={cn("flex-1 text-sm", s.done ? "text-muted line-through decoration-border-strong" : "text-foreground")}>
                {s.label}
              </span>
              {!s.done ? (
                <ArrowRight className="size-4 text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" aria-hidden />
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

const RECAP_SLOTS = [
  { title: "Topics covered", body: "What you studied, in order", Icon: BookOpen },
  { title: "Struggled with", body: "Concepts you missed or rated hard", Icon: Target },
  { title: "Needs another look", body: "Queued for today's recall", Icon: Repeat },
];

export function YesterdayCard() {
  return (
    <Card className="p-0 sm:p-5">
      <div className="p-4 pb-0 sm:p-0">
        <CardHeader icon={<History />} title="What we learned yesterday" description="A short recap before today's learning." />
      </div>
      {/* Phones: compact list rows. Larger screens: three placeholder tiles. */}
      <ul className="mt-3 divide-y divide-border border-y border-border sm:hidden">
        {RECAP_SLOTS.map(({ title, body, Icon }) => (
          <li key={title} className="flex items-center gap-3 px-4 py-3">
            <Icon className="size-4 shrink-0 text-subtle" aria-hidden />
            <div className="min-w-0">
              <p className="text-[0.8125rem] font-medium text-foreground-2">{title}</p>
              <p className="text-xs text-muted">{body}</p>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-5 hidden grid-cols-3 gap-3 sm:grid">
        {RECAP_SLOTS.map((x) => (
          <div key={x.title} className="rounded-xl border border-dashed border-border-strong/70 bg-surface-2/50 p-3.5">
            <p className="text-[0.8125rem] font-medium text-foreground-2">{x.title}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted">{x.body}</p>
          </div>
        ))}
      </div>
      <p className="px-4 py-3.5 text-xs leading-relaxed text-muted sm:mt-4 sm:p-0 sm:text-[0.8125rem]">
        Nothing to recap yet. After your first study session, this fills in automatically.
      </p>
    </Card>
  );
}

/** Two compact stat tiles shown under the hero on phones and tablets (the sidebar cards take over on desktop). */
export function QuickStats({ exam, current }: { exam: HomeViewProps["exam"]; current: HomeViewProps["current"] }) {
  const posting = current[0];
  const tile =
    "flex min-h-[7.25rem] flex-col rounded-card border border-border bg-surface p-4 shadow-sm transition-colors active:bg-surface-2";
  return (
    <div className="grid grid-cols-2 gap-3 xl:hidden">
      <Link href="/settings" className={tile}>
        <span className="flex items-center gap-1.5 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-muted">
          <CalendarClock className="size-3.5" aria-hidden />
          Next exam
        </span>
        {exam ? (
          <>
            <span className="mt-auto flex items-baseline gap-1 pt-3">
              <span className="text-[1.75rem] font-semibold leading-none tracking-[-0.03em] tabular-nums">{exam.daysLeft}</span>
              <span className="text-xs font-medium text-muted">{exam.daysLeft === 1 ? "day" : "days"}</span>
            </span>
            <span className="mt-1 truncate text-xs text-muted">{exam.title}</span>
          </>
        ) : (
          <>
            <span className="mt-auto pt-3 text-sm font-semibold">None yet</span>
            <span className="mt-0.5 flex items-center gap-1 text-xs font-medium text-primary">
              Add exam <ArrowRight className="size-3" aria-hidden />
            </span>
          </>
        )}
      </Link>
      <Link href="/settings" className={tile}>
        <span className="flex items-center gap-1.5 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-muted">
          <Stethoscope className="size-3.5" aria-hidden />
          Posting
        </span>
        {posting ? (
          <>
            <span className="mt-auto truncate pt-3 text-sm font-semibold">{posting.postingName}</span>
            {posting.progress !== null ? (
              <>
                <Meter value={posting.progress} className="mt-2" />
                <span className="mt-1.5 text-xs tabular-nums text-muted">{Math.round(posting.progress * 100)}% elapsed</span>
              </>
            ) : (
              <span className="mt-0.5 text-xs text-muted">Add dates to track</span>
            )}
          </>
        ) : (
          <>
            <span className="mt-auto pt-3 text-sm font-semibold">Not set</span>
            <span className="mt-0.5 flex items-center gap-1 text-xs font-medium text-primary">
              Choose one <ArrowRight className="size-3" aria-hidden />
            </span>
          </>
        )}
      </Link>
    </div>
  );
}

export function ExamCard({ exam }: { exam: HomeViewProps["exam"] }) {
  if (!exam) {
    return (
      <Card>
        <CardHeader icon={<CalendarClock />} title="Next exam" description="No upcoming exams yet." />
        <p className="mt-3 text-[0.8125rem] leading-relaxed text-muted">
          Add your exam dates and revision priority will rise as each one gets closer.
        </p>
        <Button asChild variant="secondary" size="sm" className="mt-4">
          <Link href="/settings">
            Add an exam
            <ArrowRight aria-hidden />
          </Link>
        </Button>
      </Card>
    );
  }
  return (
    <Card>
      <Eyebrow>Next exam</Eyebrow>
      <div className="mt-3 flex items-end gap-2">
        <span className="text-[2.75rem] font-semibold leading-none tracking-[-0.04em] tabular-nums">{exam.daysLeft}</span>
        <span className="pb-1 text-sm font-medium text-muted">{exam.daysLeft === 1 ? "day to go" : "days to go"}</span>
      </div>
      <div className="mt-4 border-t border-border pt-4">
        <p className="text-sm font-semibold">{exam.title}</p>
        <p className="mt-0.5 text-[0.8125rem] text-muted">
          {exam.dateLabel}
          {exam.subjectName ? ` · ${exam.subjectName}` : ""}
        </p>
      </div>
    </Card>
  );
}

export function PostingsCard({ current }: { current: HomeViewProps["current"] }) {
  return (
    <Card>
      <div className="flex items-center justify-between">
        <Eyebrow>Current posting</Eyebrow>
        <Link href="/settings" className="text-xs font-medium text-muted hover:text-foreground">
          Edit
        </Link>
      </div>
      {current.length > 0 ? (
        <ul className="mt-4 space-y-4">
          {current.map((p) => (
            <li key={p.postingName}>
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold">{p.postingName}</p>
                {p.progress !== null ? (
                  <span className="text-xs font-medium tabular-nums text-muted">{Math.round(p.progress * 100)}%</span>
                ) : null}
              </div>
              {p.progress !== null ? (
                <>
                  <Meter value={p.progress} className="mt-2" />
                  <p className="mt-1.5 text-xs text-muted">of the posting elapsed</p>
                </>
              ) : (
                <p className="mt-1 text-xs text-muted">Add start and end dates to track the posting.</p>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-[0.8125rem] leading-relaxed text-muted">
          No current posting set.{" "}
          <Link className="font-medium text-primary hover:underline" href="/settings">
            Choose one
          </Link>{" "}
          so your plan leans towards it.
        </p>
      )}
    </Card>
  );
}

export function ProgressCard() {
  return (
    <Card>
      <div className="flex items-center justify-between">
        <Eyebrow>Your progress</Eyebrow>
        <Link href="/progress" aria-label="Open progress" className="-m-1.5 p-1.5 text-subtle hover:text-foreground">
          <ArrowUpRight className="size-4" aria-hidden />
        </Link>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-1 xl:gap-4">
        <MiniScore tone="primary" label="Academic mastery" sublabel="From recall and questions" />
        <MiniScore tone="accent" label="Clinical competence" sublabel="From cases and OSCE stations" />
      </div>
      <div className="mt-4 flex gap-2.5 rounded-xl bg-surface-2 p-3 text-xs leading-relaxed text-muted xl:mt-5">
        <IconTile size="sm" tone="neutral" className="size-6 rounded-md [&_svg]:size-3.5">
          <Brain />
        </IconTile>
        Tracked separately: answering MCQs never counts as clinical competence.
      </div>
    </Card>
  );
}

/** Ring stacked over its label on phones, beside it on desktop. No value until there is evidence. */
function MiniScore({ tone, label, sublabel }: { tone: "primary" | "accent"; label: string; sublabel: string }) {
  return (
    <>
      <div className="flex flex-col items-center rounded-xl bg-surface-2/60 p-3 text-center xl:hidden">
        <ProgressRing value={null} size={52} stroke={5} tone={tone} label="" className="gap-0 [&>div:last-child]:hidden" />
        <p className="mt-2 text-[0.8125rem] font-semibold leading-tight">{label}</p>
        <p className="mt-0.5 text-[0.6875rem] leading-snug text-muted">{sublabel}</p>
      </div>
      <ProgressRing value={null} size={60} stroke={6} tone={tone} label={label} sublabel={sublabel} className="hidden xl:flex" />
    </>
  );
}

function StatsStrip({ learner }: { learner: NonNullable<HomeViewProps["learner"]> }) {
  const chip = "flex min-w-0 flex-1 items-center gap-2.5 rounded-card border border-border bg-surface px-3.5 py-3 shadow-xs";
  return (
    <div className="flex gap-2.5">
      <div className={chip}>
        <Flame className={cn("size-5 shrink-0", learner.streak > 0 ? "text-warning" : "text-subtle")} aria-hidden />
        <div className="min-w-0">
          <p className="text-base font-semibold leading-none tabular-nums">{learner.streak}</p>
          <p className="mt-1 truncate text-[0.6875rem] text-muted">{learner.todayDone ? "streak · done today" : "day streak"}</p>
        </div>
      </div>
      <div className={chip}>
        <Sparkles className="size-5 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-semibold leading-none tabular-nums">{learner.totalXp.toLocaleString("en-GB")} XP</p>
          <Meter value={learner.levelProgress} className="mt-1.5 h-1" />
          <p className="mt-1 truncate text-[0.6875rem] text-muted">{learner.levelName}</p>
        </div>
      </div>
      <Link href="/round" className={cn(chip, "transition-colors active:bg-surface-2")}>
        <Repeat className={cn("size-5 shrink-0", learner.dueCount > 0 ? "text-accent" : "text-subtle")} aria-hidden />
        <div className="min-w-0">
          <p className="text-base font-semibold leading-none tabular-nums">{learner.dueCount}</p>
          <p className="mt-1 truncate text-[0.6875rem] text-muted">due now</p>
        </div>
      </Link>
    </div>
  );
}

function ReadyToLearn({ lessons }: { lessons: NonNullable<HomeViewProps["lessons"]> }) {
  return (
    <Card className="p-0">
      <div className="px-4 pb-3 pt-4 sm:px-5 sm:pt-5">
        <CardHeader icon={<BookOpen />} title="Ready to learn" description="Short parts, a quick check after each, then it joins your reviews." />
      </div>
      <ul className="divide-y divide-border border-t border-border">
        {lessons.map((l) => {
          const done = l.passed >= l.total;
          return (
            <li key={l.slug}>
              <Link
                href={done ? `/learn/topic/${l.slug}` : `/study/${l.slug}`}
                className="group flex items-center gap-3.5 px-4 py-3 transition-colors hover:bg-surface-2/60 active:bg-surface-2 sm:px-5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{l.title}</p>
                  <p className="text-xs text-muted">
                    {l.subjectName} · {l.passed}/{l.total} parts
                  </p>
                  <Meter value={l.total ? l.passed / l.total : 0} className="mt-2 h-1" />
                </div>
                <span className={cn("text-xs font-semibold", done ? "text-success" : "text-primary")}>
                  {done ? "Done" : l.passed > 0 ? "Continue" : "Start"}
                </span>
                <ChevronRight className="size-4 text-subtle transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

export function HomeSkeleton() {
  return (
    <div className="space-y-5 sm:space-y-8" aria-busy>
      <div className="space-y-2">
        <div className="h-3 w-40 animate-pulse rounded bg-surface-3/70" />
        <div className="h-8 w-64 animate-pulse rounded-lg bg-surface-3/70" />
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <div className="h-72 animate-pulse rounded-[1.25rem] bg-surface-3/70" />
          <div className="h-48 animate-pulse rounded-card bg-surface-3/70" />
        </div>
        <div className="space-y-6">
          <div className="h-40 animate-pulse rounded-card bg-surface-3/70" />
          <div className="h-32 animate-pulse rounded-card bg-surface-3/70" />
        </div>
      </div>
    </div>
  );
}

