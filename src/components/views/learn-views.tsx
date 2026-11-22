import Link from "next/link";
import { ArrowRight, BookOpenCheck, Check, CheckCircle2, ChevronLeft, ChevronRight, FileText, GitBranch, ListChecks, Lock, Network, ShieldCheck } from "lucide-react";
import { SubjectIcon, TEMPLATE_LABEL } from "@/components/learn/subject-icon";
import { GenerateLesson } from "@/components/learning/generate-lesson";
import { buttonVariants } from "@/components/ui/button";
import { Badge, Card, CardHeader, Eyebrow, IconTile, Meter, PageHeader, SectionTitle, Skeleton } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

/* ───────────────────────────── Subjects ───────────────────────────── */

export type SubjectSummary = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  topicCount: number;
  isMajor: boolean;
};

export function LearnHeader() {
  return (
    <PageHeader
      eyebrow="Curriculum"
      title="Learn"
      subtitle="Every posting, specialty and topic in one place. Final postings come first; earlier ones stay in rotation for revision."
    />
  );
}

export function SubjectsView({ subjects }: { subjects: SubjectSummary[] }) {
  const major = subjects.filter((s) => s.isMajor);
  const previous = subjects.filter((s) => !s.isMajor);

  if (subjects.length === 0) {
    return (
      <Card className="text-sm text-muted">No curriculum found. Run the catalogue seed (README → Setup).</Card>
    );
  }

  return (
    <div className="animate-fade-up space-y-7 sm:space-y-10">
      <section>
        <SectionTitle title="Final postings" description="Highest priority in your daily plan" />
        <div className="grid gap-2.5 lg:grid-cols-3 lg:gap-4">
          {major.map((s) => (
            <MajorSubjectCard key={s.id} {...s} />
          ))}
        </div>
      </section>
      <section>
        <SectionTitle title="Previous postings" description="Kept in spaced revision so they don't fade" />
        {/* Cells draw their own right/bottom rules; the outer edge is clipped, so incomplete rows stay clean. */}
        <Card className="overflow-hidden p-0">
          <div className="-mb-px -mr-px grid sm:grid-cols-2 xl:grid-cols-3">
            {previous.map((s) => (
              <CompactSubjectRow key={s.id} {...s} />
            ))}
          </div>
        </Card>
      </section>
    </div>
  );
}

function MajorSubjectCard({ slug, name, description, topicCount }: SubjectSummary) {
  return (
    <Link
      href={`/learn/${slug}`}
      className="group relative flex items-center gap-3.5 overflow-hidden rounded-card border border-border bg-surface p-3.5 shadow-sm transition-[border-color,box-shadow,transform,background-color] duration-200 active:bg-surface-2 lg:flex-col lg:items-stretch lg:gap-0 lg:p-5 lg:hover:-translate-y-0.5 lg:hover:border-border-strong lg:hover:shadow-md lg:active:bg-surface"
    >
      <div
        aria-hidden
        className="absolute -right-10 -top-10 hidden size-36 rounded-full bg-primary-soft opacity-70 blur-2xl transition-opacity group-hover:opacity-100 lg:block"
      />
      <div className="relative flex items-start justify-between">
        <IconTile size="lg">
          <SubjectIcon slug={slug} />
        </IconTile>
        <Badge tone="primary" dot className="hidden lg:inline-flex">
          Priority
        </Badge>
      </div>
      <div className="relative min-w-0 flex-1 lg:mt-5">
        <h3 className="truncate text-[0.9375rem] font-semibold tracking-[-0.015em] lg:text-[1.0625rem]">{name}</h3>
        <p className="text-xs tabular-nums text-muted lg:hidden">{topicCount} topics</p>
        <p className="mt-1 hidden line-clamp-2 text-[0.8125rem] leading-relaxed text-muted lg:block">{description}</p>
      </div>
      <ChevronRight className="size-4 shrink-0 text-subtle lg:hidden" aria-hidden />
      <div className="relative mt-5 hidden items-center justify-between border-t border-border pt-4 text-[0.8125rem] lg:flex">
        <span className="text-muted">
          <span className="font-semibold tabular-nums text-foreground">{topicCount}</span> topics
        </span>
        <span className="flex items-center gap-1 font-medium text-primary">
          Open
          <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </span>
      </div>
    </Link>
  );
}

function CompactSubjectRow({ slug, name, topicCount }: SubjectSummary) {
  return (
    <Link
      href={`/learn/${slug}`}
      className="group flex items-center gap-3.5 border-b border-r border-border bg-surface px-4 py-3 transition-colors hover:bg-surface-2/70 active:bg-surface-2 sm:py-3.5"
    >
      <IconTile tone="neutral" size="sm" className="group-hover:bg-primary-soft group-hover:text-primary-soft-fg">
        <SubjectIcon slug={slug} />
      </IconTile>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{name}</p>
        <p className="text-xs tabular-nums text-muted">{topicCount} topics</p>
      </div>
      <ChevronRight className="size-4 text-subtle transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}

export function SubjectsSkeleton() {
  return (
    <div className="space-y-10">
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-52" />
        ))}
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}

/* ───────────────────────────── Subject ───────────────────────────── */

export type SubjectDetail = {
  subject: { slug: string; name: string; description: string | null; isMajor: boolean };
  postings: string[];
  specialties: {
    id: string;
    name: string;
    topics: {
      topicId: string | null;
      topicSlug: string | null;
      topicTitle: string | null;
      difficulty: number | null;
      isSample: boolean | null;
      systemName: string | null;
    }[];
  }[];
};

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="-ml-1 mb-5 inline-flex h-8 items-center gap-1 rounded-lg pl-1 pr-2.5 text-[0.8125rem] font-medium text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
    >
      <ChevronLeft className="size-4" aria-hidden />
      {children}
    </Link>
  );
}

export type TopicStateInfo = { state: "done" | "in_progress" | "ready" | "no_lesson"; passed: number; total: number };

/** Small state marker on each topic row: done ✓, in progress (ring), ready (filled dot), no lesson (empty ring). */
function StateMarker({ info }: { info?: TopicStateInfo }) {
  const state = info?.state ?? "no_lesson";
  if (state === "done")
    return (
      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-success text-white" title="Done">
        <Check className="size-3" strokeWidth={3} aria-hidden />
        <span className="sr-only">Done</span>
      </span>
    );
  if (state === "in_progress")
    return (
      <span className="relative flex size-5 shrink-0 items-center justify-center rounded-full ring-2 ring-inset ring-primary" title={`${info!.passed}/${info!.total} parts`}>
        <span className="size-2 rounded-full bg-primary" />
        <span className="sr-only">In progress</span>
      </span>
    );
  if (state === "ready")
    return (
      <span className="flex size-5 shrink-0 items-center justify-center" title="Lesson ready">
        <span className="size-2.5 rounded-full bg-primary/70" />
        <span className="sr-only">Lesson ready</span>
      </span>
    );
  return (
    <span className="flex size-5 shrink-0 items-center justify-center" title="No lesson yet">
      <span className="size-2 rounded-full ring-[1.5px] ring-inset ring-border-strong" />
      <span className="sr-only">No lesson yet</span>
    </span>
  );
}

export function SubjectView({
  data,
  states = {},
  recommended = null,
}: {
  data: SubjectDetail;
  states?: Record<string, TopicStateInfo>;
  recommended?: string | null;
}) {
  const topicTotal = data.specialties.reduce((n, s) => n + s.topics.length, 0);

  return (
    <div className="animate-fade-up">
      <header className="mb-6 flex items-center gap-4 sm:mb-8 sm:gap-5">
        <IconTile size="lg" className="sm:size-14 sm:rounded-2xl sm:[&_svg]:size-7">
          <SubjectIcon slug={data.subject.slug} />
        </IconTile>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold leading-tight tracking-[-0.025em] sm:text-[1.625rem] md:text-[1.875rem]">
            {data.subject.name}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[0.8125rem] text-muted">
            {data.postings.map((p) => (
              <Badge key={p}>{p}</Badge>
            ))}
            <span className="tabular-nums">
              {data.specialties.length} specialties · {topicTotal} topics
            </span>
          </div>
        </div>
      </header>

      {/* Phones/tablets: swipeable specialty chips replace the side index. */}
      {data.specialties.length > 1 ? (
        <nav
          aria-label="Jump to specialty"
          className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:hidden [&::-webkit-scrollbar]:hidden"
        >
          {data.specialties.map((sp) => (
            <a
              key={sp.id}
              href={`#sp-${sp.id}`}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-border bg-surface px-3 text-[0.8125rem] font-medium text-foreground-2 shadow-xs active:bg-surface-2"
            >
              {sp.name}
              <span className="text-xs tabular-nums text-subtle">{sp.topics.length}</span>
            </a>
          ))}
        </nav>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-[13rem_minmax(0,1fr)]">
        {/* Specialty index — desktop only, jumps to sections. */}
        <nav aria-label="Specialties" className="hidden lg:block">
          <div className="sticky top-10">
            <Eyebrow className="mb-2 px-2.5">Specialties</Eyebrow>
            <ul className="space-y-0.5">
              {data.specialties.map((sp) => (
                <li key={sp.id}>
                  <a
                    href={`#sp-${sp.id}`}
                    className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[0.8125rem] text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
                  >
                    <span className="truncate">{sp.name}</span>
                    <span className="text-xs tabular-nums text-subtle">{sp.topics.length}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </nav>

        <div className="min-w-0 space-y-6 sm:space-y-8">
          {data.specialties.map((sp) => (
            <section key={sp.id} id={`sp-${sp.id}`} className="scroll-mt-20">
              <SectionTitle
                title={sp.name}
                action={<span className="text-xs tabular-nums text-subtle">{sp.topics.length} topics</span>}
              />
              <Card className="overflow-hidden p-0">
                {sp.topics.length > 0 ? (
                  <ul className="divide-y divide-border">
                    {sp.topics.map((t) => (
                      <li key={t.topicId}>
                        <Link
                          href={`/learn/topic/${t.topicSlug}`}
                          className="group flex items-center gap-3.5 px-4 py-3 transition-colors hover:bg-surface-2/60 active:bg-surface-2 sm:gap-4 sm:px-5 sm:py-3.5"
                        >
                          <StateMarker info={t.topicSlug ? states[t.topicSlug] : undefined} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">{t.topicTitle}</p>
                            {t.systemName ? <p className="mt-0.5 truncate text-xs text-muted">{t.systemName}</p> : null}
                          </div>
                          {t.topicSlug && t.topicSlug === recommended ? <Badge tone="primary" dot>Recommended next</Badge> : null}
                          {t.topicSlug && states[t.topicSlug]?.state === "in_progress" ? (
                            <span className="text-xs font-medium tabular-nums text-primary">
                              {states[t.topicSlug].passed}/{states[t.topicSlug].total}
                            </span>
                          ) : null}
                          {t.difficulty ? <Difficulty value={t.difficulty} className="hidden sm:flex" /> : null}
                          <ChevronRight
                            className="size-4 shrink-0 text-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                            aria-hidden
                          />
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="px-5 py-4 text-sm text-muted">No topics yet.</p>
                )}
              </Card>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

function Difficulty({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("items-center gap-0.5", className)} title={`Difficulty ${value} of 5`}>
      <span className="sr-only">Difficulty {value} of 5</span>
      {Array.from({ length: 5 }, (_, i) => (
        <span
          key={i}
          aria-hidden
          className={cn("h-2.5 w-1 rounded-full", i < value ? "bg-primary/70" : "bg-surface-3")}
        />
      ))}
    </span>
  );
}

/* ───────────────────────────── Topic ───────────────────────────── */

type Relation = { slug: string; title: string; kind: string };
export type TopicDetail = {
  topic: {
    slug: string;
    title: string;
    summary: string | null;
    difficulty: number;
    lessonTemplate: string;
    isSample: boolean;
    specialtyName: string;
    subjectName: string;
    subjectSlug: string;
    systemName: string | null;
  };
  prerequisites: Relation[];
  related: Relation[];
  leadsTo: Relation[];
  postings: string[];
};

/** How each lesson template is organised. This is structure, not content. */
const LESSON_OUTLINE: Record<string, string[]> = {
  clinical: ["Definition & classification", "Pathophysiology", "Clinical presentation", "Investigations", "Management", "Complications & exam pearls"],
  pharmacology: ["Mechanism of action", "Indications", "Contraindications", "Adverse effects", "Prescribing considerations"],
  radiology: ["Relevant anatomy", "Modalities & indications", "Systematic interpretation", "Key findings", "Pitfalls"],
  community: ["Concepts & definitions", "Epidemiology", "Calculations", "Population interventions", "Nigerian & WHO guidance"],
  skills: ["Indications & preparation", "Step-by-step sequence", "Findings to elicit", "Interpretation", "Safety"],
  basic_science: ["Core principles", "Mechanisms", "Clinical relevance", "Common misconceptions"],
};

export type LessonSummary = { sections: { title: string; status: "locked" | "open" | "passed" | "stuck" }[] };

function LessonCard({ slug, lesson }: { slug: string; lesson: LessonSummary }) {
  const passed = lesson.sections.filter((s) => s.status === "passed").length;
  const total = lesson.sections.length;
  const started = passed > 0;
  const finished = passed === total;
  return (
    <Card className="overflow-hidden p-0">
      <div className="flex items-center gap-3.5 p-4 sm:gap-4 sm:p-6">
        <IconTile size="md" tone={finished ? "success" : "primary"} className="sm:size-12 sm:rounded-xl sm:[&_svg]:size-6">
          {finished ? <CheckCircle2 /> : <BookOpenCheck />}
        </IconTile>
        <div className="min-w-0 flex-1">
          <h2 id="lesson-title" className="text-[0.9375rem] font-semibold">
            {finished ? "Lesson complete" : started ? "Continue the lesson" : "Start the lesson"}
          </h2>
          <p className="mt-0.5 text-[0.8125rem] text-muted">
            {passed}/{total} parts unlocked · a short check after each part
          </p>
        </div>
      </div>
      <div className="px-4 sm:px-6">
        <Meter value={total ? passed / total : 0} />
      </div>
      <ol className="mt-3 border-t border-border">
        {lesson.sections.map((s, i) => (
          <li key={s.title} className="flex items-center gap-3.5 border-b border-border px-4 py-3 last:border-0 sm:gap-4 sm:px-6">
            <span
              className={cn(
                "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-medium tabular-nums ring-1 ring-inset",
                s.status === "passed" && "bg-primary text-primary-foreground ring-transparent",
                s.status === "open" && "bg-primary-soft text-primary-soft-fg ring-primary/20",
                s.status === "stuck" && "bg-warning-soft text-warning ring-warning/20",
                s.status === "locked" && "bg-surface-2 text-subtle ring-border",
              )}
            >
              {s.status === "passed" ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : s.status === "locked" ? <Lock className="size-3" aria-hidden /> : i + 1}
            </span>
            <span className={cn("text-sm", s.status === "locked" ? "text-muted" : "text-foreground-2")}>{s.title}</span>
          </li>
        ))}
      </ol>
      <div className="border-t border-border bg-surface-2/40 p-4 sm:px-6">
        <Link
          href={finished ? "/round" : `/study/${slug}`}
          className={cn(buttonVariants({ size: "lg" }), "w-full sm:w-auto")}
        >
          {finished ? "Review it" : started ? "Continue" : "Start learning"}
          <ArrowRight aria-hidden />
        </Link>
      </div>
    </Card>
  );
}

export function TopicView({ data, lesson }: { data: TopicDetail; lesson?: LessonSummary | null }) {
  const { topic } = data;
  const outline = LESSON_OUTLINE[topic.lessonTemplate] ?? LESSON_OUTLINE.clinical;
  const hasConnections = data.prerequisites.length + data.related.length + data.leadsTo.length > 0;

  return (
    <div className="animate-fade-up">
      <header className="mb-6 max-w-3xl sm:mb-8">
        <Eyebrow>
          {topic.subjectName} · {topic.specialtyName}
        </Eyebrow>
        <h1 className="mt-2 text-[1.625rem] font-semibold leading-tight tracking-[-0.025em] md:text-[2.125rem]">
          {topic.title}
        </h1>
        {topic.summary ? <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted">{topic.summary}</p> : null}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Badge tone="accent">{TEMPLATE_LABEL[topic.lessonTemplate] ?? topic.lessonTemplate}</Badge>
          {topic.systemName ? <Badge>{topic.systemName}</Badge> : null}
          <Badge>
            <Difficulty value={topic.difficulty} className="flex" />
            {topic.difficulty}/5
          </Badge>
          {topic.isSample ? <Badge tone="warning">Sample content</Badge> : null}
        </div>
        {data.postings.length > 0 ? (
          <p className="mt-3 text-[0.8125rem] text-muted">Taught in {data.postings.join(", ")}</p>
        ) : null}
      </header>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <section aria-labelledby="lesson-title" className="min-w-0">
          {lesson ? (
            <LessonCard slug={topic.slug} lesson={lesson} />
          ) : (
          <Card className="p-0">
            <div className="flex items-start gap-3.5 p-4 sm:gap-4 sm:p-6">
              <IconTile size="md" className="sm:size-12 sm:rounded-xl sm:[&_svg]:size-6">
                <FileText />
              </IconTile>
              <div className="min-w-0 flex-1">
                <h2 id="lesson-title" className="text-[0.9375rem] font-semibold">
                  No lesson yet
                </h2>
                <p className="mt-1 text-[0.8125rem] leading-relaxed text-muted">
                  MEDICO can write one now, following the structure below, with a short check after each part and a
                  case at the end. Every part is then fact-checked against trusted medical sources, with links.
                </p>
              </div>
            </div>
            <ol className="border-t border-border">
              {outline.map((step, i) => (
                <li
                  key={step}
                  className="flex items-center gap-3.5 border-b border-border px-4 py-3 last:border-0 sm:gap-4 sm:px-6"
                >
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xs font-medium tabular-nums text-muted ring-1 ring-inset ring-border">
                    {i + 1}
                  </span>
                  <span className="text-sm text-foreground-2">{step}</span>
                </li>
              ))}
            </ol>
            <div className="border-t border-border bg-surface-2/40 p-4 sm:px-6">
              <GenerateLesson slug={topic.slug} />
            </div>
          </Card>
          )}
          <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
            <ShieldCheck className="size-3.5" aria-hidden />
            Unverified material is never shown as validated teaching content.
          </p>
        </section>

        <aside className="min-w-0 space-y-6">
          {hasConnections ? (
            <Card>
              <CardHeader icon={<Network />} title="Connections" description="These links decide which topics are mixed together in revision." />
              <div className="mt-5 space-y-5">
                <RelationGroup label="Builds on" icon={<ListChecks />} items={data.prerequisites} />
                <RelationGroup label="Related" icon={<GitBranch />} items={data.related} />
                <RelationGroup label="Foundation for" icon={<ArrowRight />} items={data.leadsTo} />
              </div>
            </Card>
          ) : (
            <Card>
              <CardHeader icon={<Network />} title="Connections" description="No linked topics yet." />
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}

function RelationGroup({ label, icon, items }: { label: string; icon: React.ReactNode; items: Relation[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted [&_svg]:size-3.5">
        {icon}
        {label}
      </p>
      <ul className="space-y-1">
        {items.map((r) => (
          <li key={`${r.kind}-${r.slug}`}>
            <Link
              href={`/learn/topic/${r.slug}`}
              className="group -mx-2 flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-surface-2"
            >
              <span className="min-w-0 flex-1 truncate">{r.title}</span>
              {r.kind === "contrast" ? <Badge>Compare</Badge> : null}
              {r.kind === "complication_of" ? <Badge tone="warning">Complication</Badge> : null}
              <ChevronRight className="size-3.5 text-subtle group-hover:text-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
