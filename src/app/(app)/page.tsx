import Link from "next/link";
import { Suspense } from "react";
import { and, count, eq, isNull, lte, sql, sum } from "drizzle-orm";
import { ArrowRight, BookOpen, ChevronRight, Clock3, Flame, Repeat, Sparkles, Zap } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/primitives";
import { ExamCard, PostingsCard, ProgressCard, QuickStats, SetupCard, YesterdayCard } from "@/components/views/home-view";
import { buildDailyPlan, type PlanItem } from "@/server/learning/planner";
import { listDueChecks } from "@/server/repos/lesson-gates";
import { currentPostings, nextExam, postingProgress, setupChecklist } from "@/server/learning/setup-status";
import { listExams, listPostingsForUser } from "@/server/repos/profile";
import { getWeeklyExamStatus } from "@/server/repos/weekly-exam";
import { WeeklyExamCard } from "@/components/exam/weekly-exam-card";
import { cn } from "@/lib/utils";
import { getCurrentUser } from "@/server/auth";
import { db } from "@/server/db/client";
import {
  lessonSections,
  lessons,
  reviewStates,
  sectionProgress,
  specialties,
  streakDays,
  subjects,
  topics,
  userProfiles,
  xpTransactions,
} from "@/server/db/schema";

/**
 * Home: deliberately simple. One query at a time, straight to the database, no shared heavy
 * modules. Everything here is per-request (signed-in user, current time).
 */
export default function HomePage() {
  return (
    <Suspense fallback={<HomeLoading />}>
      <Home />
    </Suspense>
  );
}

function greeting(timeZone: string) {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone }).format(new Date()));
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

async function Home() {
  const user = await getCurrentUser();
  const now = new Date();

  // 1. Profile (name + timezone).
  const [profile] = await db
    .select({ name: userProfiles.displayName, tz: userProfiles.timezone, minutes: userProfiles.dailyGoalMinutes })
    .from(userProfiles)
    .where(eq(userProfiles.userId, user.id));
  const timeZone = profile?.tz ?? "Africa/Lagos";
  const today = new Intl.DateTimeFormat("en-CA", { timeZone }).format(now);

  // 2. Total XP.
  const [xp] = await db.select({ total: sum(xpTransactions.amount) }).from(xpTransactions).where(eq(xpTransactions.userId, user.id));
  const totalXp = Number(xp?.total ?? 0);

  // 3. Cards due now.
  const [due] = await db
    .select({ n: count() })
    .from(reviewStates)
    .where(and(eq(reviewStates.userId, user.id), eq(reviewStates.isSuspended, false), lte(reviewStates.due, now)));
  const dueCount = due?.n ?? 0;

  // 4. Streak: consecutive qualified days ending today or yesterday.
  const days = await db
    .select({ day: streakDays.day })
    .from(streakDays)
    .where(and(eq(streakDays.userId, user.id), eq(streakDays.qualified, true)));
  const qualified = new Set(days.map((d) => d.day));
  const doneToday = qualified.has(today);
  let streak = 0;
  const cursor = new Date(`${today}T00:00:00Z`);
  if (!doneToday) cursor.setUTCDate(cursor.getUTCDate() - 1);
  while (qualified.has(cursor.toISOString().slice(0, 10))) {
    streak++;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  // 5. Lessons with this user's progress.
  const lessonRows = await db
    .select({
      slug: topics.slug,
      title: topics.title,
      subject: subjects.name,
      subjectSlug: subjects.slug,
      total: count(lessonSections.id),
      passed: sql<number>`count(${sectionProgress.lessonSectionId}) filter (where ${sectionProgress.status} = 'passed')`.mapWith(Number),
    })
    .from(lessons)
    .innerJoin(topics, eq(lessons.topicId, topics.id))
    .innerJoin(specialties, eq(topics.specialtyId, specialties.id))
    .innerJoin(subjects, eq(specialties.subjectId, subjects.id))
    .innerJoin(lessonSections, eq(lessonSections.lessonId, lessons.id))
    .leftJoin(sectionProgress, and(eq(sectionProgress.lessonSectionId, lessonSections.id), eq(sectionProgress.userId, user.id)))
    .where(isNull(lessons.ownerId))
    .groupBy(topics.slug, topics.title, subjects.name, subjects.slug, subjects.sortOrder)
    .orderBy(subjects.sortOrder);

  // 6. Postings and upcoming exams (setup checklist).
  const postings = await listPostingsForUser(user.id);
  const exams = await listExams(user.id, { upcomingOnly: true });
  const steps = setupChecklist({ displayName: profile?.name ?? null, postings, exams });
  const stepsDone = steps.filter((s) => s.done).length;
  const upcoming = nextExam(exams, now);
  const exam = upcoming
    ? {
        title: upcoming.title,
        subjectName: upcoming.subjectName,
        daysLeft: upcoming.daysLeft,
        dateLabel: new Date(`${upcoming.examDate}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long" }),
      }
    : null;
  // 7. Today's plan (pure planner: reviews first, then lesson parts by priority).
  const slugBySubjectName = new Map(postings.map((p) => [p.subjectName, p.subjectSlug]));
  const dueChecks = await listDueChecks(user.id, now);
  const weeklyExam = await getWeeklyExamStatus(user.id);
  const plan = buildDailyPlan({
    minutes: profile?.minutes ?? 30,
    dueCount,
    checks: dueChecks,
    lessons: lessonRows.map((l) => ({ slug: l.slug, title: l.title, subjectSlug: l.subjectSlug, subjectName: l.subject, total: l.total, passed: l.passed })),
    postings: postings.map((p) => ({ subjectSlug: p.subjectSlug, isMajor: p.isMajor, status: p.status })),
    exams: exams.map((e) => ({ subjectSlug: e.subjectName ? (slugBySubjectName.get(e.subjectName) ?? null) : null, daysLeft: Math.round((new Date(`${e.examDate}T00:00:00Z`).getTime() - new Date(`${today}T00:00:00Z`).getTime()) / 86_400_000) })),
  });

  const current = currentPostings(postings).map((p) => ({ postingName: p.postingName, subjectName: p.subjectName, progress: postingProgress(p, now) }));

  // The big button starts the first lesson in Today's plan (falls back to any unfinished lesson).
  const firstPlanned = plan.items.find((i) => i.kind === "lesson");
  const nextLesson =
    lessonRows.find((l) => firstPlanned && firstPlanned.href === `/study/${l.slug}`) ?? lessonRows.find((l) => l.passed < l.total);
  const firstName = profile?.name?.split(" ")[0];

  return (
    <div className="animate-fade-up space-y-5">
      <header>
        <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.09em] text-muted">
          {now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone })}
        </p>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-[-0.025em] sm:text-[1.875rem]">
          {greeting(timeZone)}
          {firstName ? `, ${firstName}` : ""}
        </h1>
      </header>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2.5">
        <Stat icon={<Flame className={cn("size-5", streak > 0 ? "text-warning" : "text-subtle")} />} value={streak} label={doneToday ? "streak · today ✓" : "day streak"} />
        <Stat icon={<Sparkles className="size-5 text-primary" />} value={totalXp.toLocaleString("en-GB")} label="XP" />
        <Stat icon={<Repeat className={cn("size-5", dueCount > 0 ? "text-accent" : "text-subtle")} />} value={dueCount} label="due now" />
      </div>

      {/* Main action */}
      <section className="relative overflow-hidden rounded-[1.25rem] bg-brand-navy p-5 text-white shadow-md sm:p-7">
        <div aria-hidden className="absolute inset-0 -z-0 bg-[radial-gradient(120%_90%_at_100%_0%,#0f4f57_0%,transparent_55%)]" />
        <div className="relative">
          <p className="text-xs font-semibold uppercase tracking-[0.09em] text-[#5fd8cb]">Today</p>
          <h2 className="mt-2 text-xl font-semibold leading-snug">
            {dueCount > 0
              ? `${dueCount} ${dueCount === 1 ? "card is" : "cards are"} due. Clear them first.`
              : nextLesson
                ? `${nextLesson.passed > 0 ? "Keep going with" : "Start"} ${nextLesson.title}`
                : "Pick a topic and start learning"}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-white/70">
            {dueCount > 0
              ? "A 2-minute rapid round locks in what you learned before it fades."
              : "Short parts, a quick check after each. What you answer comes back on schedule."}
          </p>
          <Link
            href={dueCount > 0 ? "/round?size=5" : nextLesson ? `/study/${nextLesson.slug}` : "/learn"}
            className={cn(buttonVariants({ variant: "inverse", size: "lg" }), "mt-5 w-full sm:w-auto")}
          >
            {dueCount > 0 ? <Zap aria-hidden /> : <BookOpen aria-hidden />}
            {dueCount > 0 ? "Rapid round" : nextLesson ? "Continue" : "Browse topics"}
            <ArrowRight aria-hidden />
          </Link>
        </div>
      </section>

      <TodayPlan items={plan.items} planned={plan.plannedMinutes} goal={profile?.minutes ?? 30} />

      {weeklyExam.state === "available" || weeklyExam.state === "in_progress" ? <WeeklyExamCard status={weeklyExam} compact /> : null}

      {/* Next exam + current posting: compact tiles on phones, full cards from sm up. */}
      <div className="sm:hidden">
        <QuickStats exam={exam} current={current} />
      </div>
      <div className="hidden gap-4 sm:grid sm:grid-cols-2">
        <ExamCard exam={exam} />
        <PostingsCard current={current} />
      </div>

      {stepsDone < steps.length ? <SetupCard steps={steps} doneCount={stepsDone} /> : null}

      <YesterdayCard />

      {/* Lessons */}
      {lessonRows.length > 0 ? (
        <Card className="p-0">
          <h2 className="px-4 pb-2 pt-4 text-[0.9375rem] font-semibold sm:px-5">Ready to learn</h2>
          <ul className="divide-y divide-border border-t border-border">
            {lessonRows.map((l) => {
              const done = l.passed >= l.total;
              return (
                <li key={l.slug}>
                  <Link
                    href={done ? `/learn/topic/${l.slug}` : `/study/${l.slug}`}
                    className="flex items-center gap-3.5 px-4 py-3 transition-colors hover:bg-surface-2/60 active:bg-surface-2 sm:px-5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{l.title}</p>
                      <p className="text-xs text-muted">
                        {l.subject} · {l.passed}/{l.total} parts
                      </p>
                    </div>
                    <span className={cn("text-xs font-semibold", done ? "text-success" : "text-primary")}>
                      {done ? "Done" : l.passed > 0 ? "Continue" : "Start"}
                    </span>
                    <ChevronRight className="size-4 text-subtle" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      ) : null}

      <ProgressCard />

      <Link
        href="/learn"
        className="flex items-center justify-between rounded-card border border-border bg-surface px-4 py-3.5 text-sm font-medium shadow-xs transition-colors hover:bg-surface-2 active:bg-surface-2"
      >
        Browse all 700 topics
        <ArrowRight className="size-4 text-subtle" aria-hidden />
      </Link>
    </div>
  );
}

function Stat({ icon, value, label }: { icon: React.ReactNode; value: React.ReactNode; label: string }) {
  return (
    <div className="flex flex-col gap-1.5 rounded-card border border-border bg-surface p-3 shadow-xs">
      {icon}
      <p className="text-lg font-semibold leading-none tabular-nums">{value}</p>
      <p className="truncate text-[0.6875rem] text-muted">{label}</p>
    </div>
  );
}

function TodayPlan({ items, planned, goal }: { items: PlanItem[]; planned: number; goal: number }) {
  if (items.length === 0) return null;
  return (
    <Card className="p-0">
      <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-4 sm:px-5">
        <h2 className="text-[0.9375rem] font-semibold">Today&apos;s plan</h2>
        <span className="flex items-center gap-1 text-xs font-medium tabular-nums text-muted">
          <Clock3 className="size-3.5" aria-hidden />
          {planned} of {goal} min
        </span>
      </div>
      <ol className="divide-y divide-border border-t border-border">
        {items.map((item, i) => (
          <li key={item.href + i}>
            <Link href={item.href} className="flex items-center gap-3.5 px-4 py-3 transition-colors hover:bg-surface-2/60 active:bg-surface-2 sm:px-5">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold tabular-nums text-primary-soft-fg">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{item.title}</p>
                <p className="truncate text-xs text-muted">
                  {item.kind === "review"
                    ? "Lock in what you've learned before it fades"
                    : item.kind === "check"
                      ? "Does it still stick a day later? Pass to mark it learned"
                      : `${item.subjectName} · ${item.reason}`}
                </p>
              </div>
              <span className="shrink-0 text-xs font-medium tabular-nums text-muted">{item.minutes} min</span>
              <ChevronRight className="size-4 shrink-0 text-subtle" aria-hidden />
            </Link>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function HomeLoading() {
  return (
    <div className="space-y-5" aria-busy>
      <div className="h-8 w-56 animate-pulse rounded-lg bg-surface-3/70" />
      <div className="grid grid-cols-3 gap-2.5">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-card bg-surface-3/70" />
        ))}
      </div>
      <div className="h-48 animate-pulse rounded-[1.25rem] bg-surface-3/70" />
    </div>
  );
}
