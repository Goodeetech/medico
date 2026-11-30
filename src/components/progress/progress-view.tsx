import Link from "next/link";
import { AlertTriangle, ArrowRight, Brain, CalendarClock, CalendarDays, Check, ChevronDown, Flame, MessageSquareQuote, Stethoscope, Target, Trophy } from "lucide-react";
import { Badge, Card, EmptyState, SectionTitle } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import type { AcademicLabel } from "@/server/learning/mastery";
import { MIN_DOMAIN_ITEMS, type ActivityCell } from "@/server/learning/progress";
import type { ProgressData, TopicProgress } from "@/server/repos/progress";

const pct = (x: number | null) => (x === null ? "–" : `${Math.round(x * 100)}%`);
const nf = new Intl.NumberFormat("en-GB");

const LABEL: Record<AcademicLabel, { text: string; tone: "neutral" | "primary" | "accent" | "success" }> = {
  not_started: { text: "Not started", tone: "neutral" },
  learning: { text: "Learning", tone: "neutral" },
  familiar: { text: "Familiar", tone: "accent" },
  proficient: { text: "Proficient", tone: "primary" },
  mastered: { text: "Mastered", tone: "success" },
};

export function ProgressView({ data }: { data: ProgressData }) {
  const { stats, memory, topics, clinical, osce } = data;
  const hasEvidence = memory.cards > 0 || topics.length > 0 || clinical.cases > 0 || osce.attempts > 0 || data.exams.length > 0;
  if (!hasEvidence) {
    return (
      <EmptyState
        icon={<Brain />}
        title="No evidence yet, so no scores yet"
        body="Scores appear once you've passed lesson checkpoints, done reviews, clerked a case or tried an OSCE station. MEDICO never shows a number it can't back up."
        action={
          <Link href="/learn" className="inline-flex h-10 items-center gap-1.5 rounded-control bg-primary px-4 text-sm font-semibold text-primary-foreground">
            Start a lesson <ArrowRight className="size-4" aria-hidden />
          </Link>
        }
      />
    );
  }

  return (
    <div className="animate-fade-up space-y-8">
      <Kpis data={data} />
      <Attention data={data} />
      {topics.length ? <Topics topics={topics} /> : null}
      {data.exams.length ? <Exams exams={data.exams} /> : null}
      {clinical.cases ? <Clinical clinical={clinical} /> : null}
      {osce.attempts ? <Osce osce={osce} /> : null}
      {data.calibration ? <CalibrationCard calibration={data.calibration} /> : null}
      <Activity weeks={data.activity} streak={stats.streak} />
    </div>
  );
}

/* ───────────── Headline numbers ───────────── */

function Kpis({ data }: { data: ProgressData }) {
  const { stats, memory } = data;
  return (
    <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 lg:gap-4">
      <Tile icon={<Trophy />} label="Level" value={stats.level.name} sub={stats.level.next ? `${nf.format(stats.totalXp)} XP · ${nf.format(stats.level.xpToNext)} to ${stats.level.next}` : `${nf.format(stats.totalXp)} XP`}>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-primary-soft" aria-hidden>
          <div className="h-full rounded-full bg-primary" style={{ width: `${Math.round(stats.level.progress * 100)}%` }} />
        </div>
      </Tile>
      <Tile icon={<Flame />} label="Streak" value={`${stats.streak} ${stats.streak === 1 ? "day" : "days"}`} sub={stats.freezes ? `${stats.freezes} streak ${stats.freezes === 1 ? "freeze" : "freezes"} banked` : stats.todayDone ? "Today counted" : "Do a round today to keep it"} />
      <Tile icon={<Brain />} label="Memory strength" value={pct(memory.strength)} sub={`Chance of recalling your ${nf.format(memory.cards)} ${memory.cards === 1 ? "card" : "cards"} right now`} />
      <Tile icon={<CalendarDays />} label="Due now" value={nf.format(stats.dueCount)} sub={stats.dueCount ? "Review them before they fade" : "All caught up"} href={stats.dueCount ? "/round" : undefined} />
    </div>
  );
}

function Tile({ icon, label, value, sub, href, children }: { icon: React.ReactNode; label: string; value: string; sub: string; href?: string; children?: React.ReactNode }) {
  const body = (
    <Card className={cn("h-full p-4", href && "transition-colors hover:border-border-strong")}>
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted [&_svg]:size-3.5 [&_svg]:text-primary">
        {icon}
        {label}
      </p>
      <p className="mt-1.5 truncate text-xl font-semibold tracking-[-0.02em] tabular-nums">{value}</p>
      <p className="mt-0.5 text-xs leading-snug text-muted">{sub}</p>
      {children}
    </Card>
  );
  return href ? (
    <Link href={href} className="block">
      {body}
    </Link>
  ) : (
    body
  );
}

/* ───────────── What to do next ───────────── */

function Attention({ data }: { data: ProgressData }) {
  const rows: { icon: React.ReactNode; title: string; body: string; href: string }[] = [];
  for (const c of data.dueChecks) {
    rows.push({ icon: <CalendarClock />, title: `24-hour check: ${c.title}`, body: "5 quick questions. Pass to mark the lesson learned.", href: c.href });
  }
  if (data.memory.slipping > 0) {
    rows.push({ icon: <AlertTriangle />, title: `${data.memory.slipping} ${data.memory.slipping === 1 ? "card is" : "cards are"} slipping`, body: "Below a 70% chance of recall. A quick round brings them back.", href: "/round" });
  }
  const weak = data.clinical.domains.find((d) => d.total >= MIN_DOMAIN_ITEMS && d.rate < 0.7);
  if (weak) rows.push({ icon: <Stethoscope />, title: `In cases you score ${pct(weak.rate)} on ${weak.label.toLowerCase()}`, body: "Your weakest clinical skill. Clerk another case and focus on it.", href: "/clinical" });
  const explain = data.topics.find((t) => t.sectionsTotal > 0 && t.sectionsPassed === t.sectionsTotal && !t.explainedBack);
  if (explain) rows.push({ icon: <MessageSquareQuote />, title: `Explain back ${explain.title}`, body: "All parts done. Explain it in your own words to count it as learned.", href: `/study/${explain.slug}` });
  if (rows.length === 0) return null;
  return (
    <section>
      <SectionTitle title="Do next" />
      <Card className="p-0">
        <ul className="divide-y divide-border">
          {rows.slice(0, 3).map((r) => (
            <li key={r.title}>
              <Link href={r.href} className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-surface-2/60">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-warning-soft text-warning [&_svg]:size-4" aria-hidden>
                  {r.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{r.title}</span>
                  <span className="block text-xs leading-snug text-muted">{r.body}</span>
                </span>
                <ArrowRight className="size-4 shrink-0 text-subtle" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}

/* ───────────── Academic mastery per topic ───────────── */

const SHOWN_TOPICS = 6;

function Topics({ topics }: { topics: TopicProgress[] }) {
  const head = topics.slice(0, SHOWN_TOPICS);
  const rest = topics.slice(SHOWN_TOPICS);
  return (
    <section>
      <SectionTitle title="What you know" description="Predicted recall a week from now, weighted towards applying it. Weakest first." />
      <Card className="p-0">
        <ul className="divide-y divide-border">
          {head.map((t) => (
            <TopicRow key={t.slug} t={t} />
          ))}
        </ul>
        {rest.length ? (
          <details className="group border-t border-border">
            <summary className="flex cursor-pointer list-none items-center justify-center gap-1.5 py-3 text-sm font-medium text-primary [&::-webkit-details-marker]:hidden">
              <span className="group-open:hidden">Show all {topics.length} topics</span>
              <span className="hidden group-open:inline">Show fewer</span>
              <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <ul className="divide-y divide-border border-t border-border">
              {rest.map((t) => (
                <TopicRow key={t.slug} t={t} />
              ))}
            </ul>
          </details>
        ) : null}
      </Card>
    </section>
  );
}

function TopicRow({ t }: { t: TopicProgress }) {
  const label = LABEL[t.label];
  return (
    <li>
      <Link href={`/learn/topic/${t.slug}`} className="block px-4 py-3.5 transition-colors hover:bg-surface-2/60">
        <div className="flex items-start gap-2">
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold leading-snug">{t.title}</span>
            <span className="block text-xs text-muted">{t.subject}</span>
          </span>
          <Badge tone={label.tone}>{label.text}</Badge>
        </div>
        <div className="mt-2.5 flex items-center gap-3">
          <div
            className="h-2 flex-1 overflow-hidden rounded-full bg-primary-soft"
            role="meter"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(t.mastery * 100)}
            aria-label={`${t.title} mastery`}
          >
            <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(2, Math.round(t.mastery * 100))}%` }} />
          </div>
          <span className="w-10 shrink-0 text-right text-sm font-semibold tabular-nums">{pct(t.mastery)}</span>
        </div>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted tabular-nums">
          <span>Recall {pct(t.recall)}</span>
          <span>Why {pct(t.understanding)}</span>
          <span>Apply {pct(t.application)}</span>
          <span>
            {t.itemsLearned}/{t.itemsAvailable} items
          </span>
          {t.learned ? (
            <span className="inline-flex items-center gap-1 font-medium text-success">
              <Check className="size-3" strokeWidth={3} aria-hidden />
              Learned
            </span>
          ) : t.explainedBack ? (
            <span className="inline-flex items-center gap-1 text-success">
              <Check className="size-3" strokeWidth={3} aria-hidden />
              Explained back · 24-hour check pending
            </span>
          ) : null}
          {t.slipping ? (
            <span className="inline-flex items-center gap-1 text-warning">
              <AlertTriangle className="size-3" aria-hidden />
              {t.slipping} slipping
            </span>
          ) : null}
        </p>
      </Link>
    </li>
  );
}

/* ───────────── Weekly exams ───────────── */

const WEEK_FMT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

function Exams({ exams }: { exams: ProgressData["exams"] }) {
  return (
    <section>
      <SectionTitle title="Weekly exams" description="Mixed papers under exam conditions, newest first." />
      <Card className="p-0">
        <ul className="divide-y divide-border">
          {exams.map((e) => (
            <li key={e.id}>
              <Link href={`/exam/${e.id}/result`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2/60">
                <span className="min-w-0 flex-1 text-sm">Week of {WEEK_FMT.format(new Date(`${e.weekStart}T00:00:00Z`))}</span>
                <span className="text-xs tabular-nums text-muted">
                  {e.correct}/{e.total}
                </span>
                <ScoreChip value={e.score} />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}

/* ───────────── Clinical competence (separate from academic) ───────────── */

function Clinical({ clinical }: { clinical: ProgressData["clinical"] }) {
  const focus = clinical.domains.find((d) => d.total >= MIN_DOMAIN_ITEMS);
  return (
    <section>
      <SectionTitle title="Clinical skills" description={`Share of checklist marks earned in your last ${clinical.cases} ${clinical.cases === 1 ? "case" : "cases"}, weakest first.`} />
      <Card>
        <ul className="space-y-3">
          {clinical.domains.map((d) => {
            const thin = d.total < MIN_DOMAIN_ITEMS;
            return (
              <li key={d.domain}>
                <div className="flex items-center gap-2 text-sm">
                  <span className={cn("min-w-0 flex-1 truncate", thin && "text-muted")}>{d.label}</span>
                  {d === focus && d.rate < 0.85 ? (
                    <Badge tone="warning">
                      <Target className="size-3" aria-hidden />
                      Focus
                    </Badge>
                  ) : null}
                  <span className="w-10 shrink-0 text-right font-semibold tabular-nums">{thin ? "–" : pct(d.rate)}</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-primary-soft" title={`${d.label}: ${d.awarded} of ${d.total} marks`} aria-hidden>
                  {!thin ? <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(2, Math.round(d.rate * 100))}%` }} /> : null}
                </div>
              </li>
            );
          })}
        </ul>
        {clinical.domains.some((d) => d.total < MIN_DOMAIN_ITEMS) ? <p className="mt-3 text-xs text-subtle">– = too few marks yet to judge.</p> : null}
      </Card>
      {clinical.recent.length ? (
        <Card className="mt-3 p-0">
          <p className="border-b border-border px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.08em] text-muted">Recent cases</p>
          <ul className="divide-y divide-border">
            {clinical.recent.map((r, i) => (
              <li key={`${r.title}-${i}`} className="flex items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1 truncate text-sm">{r.title}</span>
                {r.exam ? <Badge>Exam</Badge> : null}
                <ScoreChip value={r.score} />
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </section>
  );
}

function ScoreChip({ value }: { value: number }) {
  const tone = value >= 0.7 ? "success" : value >= 0.5 ? "warning" : "danger";
  return (
    <Badge tone={tone} className="tabular-nums">
      {pct(value)}
    </Badge>
  );
}

function Osce({ osce }: { osce: ProgressData["osce"] }) {
  return (
    <section>
      <SectionTitle title="OSCE" description="Examination stations: checklist, order and examiner questions." />
      <div className="grid grid-cols-3 gap-2.5">
        {[
          { label: "Attempts", value: nf.format(osce.attempts) },
          { label: "Average", value: pct(osce.average) },
          { label: "Order", value: pct(osce.sequence) },
        ].map((k) => (
          <Card key={k.label} className="p-3.5 text-center">
            <p className="text-lg font-semibold tabular-nums">{k.value}</p>
            <p className="text-xs text-muted">{k.label}</p>
          </Card>
        ))}
      </div>
      <Card className="mt-3 p-0">
        <ul className="divide-y divide-border">
          {osce.stations.map((st) => (
            <li key={st.slug} className="flex items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm">{st.title}</span>
                <span className="block text-xs text-muted">
                  {st.attempts} {st.attempts === 1 ? "attempt" : "attempts"}
                </span>
              </span>
              <span className="text-xs text-muted">Best</span>
              <ScoreChip value={st.best} />
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}

/* ───────────── Confidence calibration ───────────── */

function CalibrationCard({ calibration }: { calibration: NonNullable<ProgressData["calibration"]> }) {
  return (
    <section>
      <SectionTitle title="How sure vs how right" description="How often you're correct at each confidence you chose in reviews." />
      <Card>
        <ul className="space-y-3">
          {calibration.levels.map((l) => (
            <li key={l.level}>
              <div className="flex items-center gap-2 text-sm">
                <span className="flex-1">{l.label}</span>
                <span className="text-xs text-muted tabular-nums">{l.answers} answers</span>
                <span className="w-10 text-right font-semibold tabular-nums">{l.answers ? pct(l.accuracy) : "–"}</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-primary-soft" aria-hidden>
                {l.answers ? <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(2, Math.round(l.accuracy * 100))}%` }} /> : null}
              </div>
            </li>
          ))}
        </ul>
        {calibration.note ? <p className="mt-4 rounded-xl bg-warning-soft px-3.5 py-2.5 text-sm leading-relaxed text-foreground-2 ring-1 ring-inset ring-warning/20">{calibration.note}</p> : null}
      </Card>
    </section>
  );
}

/* ───────────── Activity ───────────── */

const LEVEL_CLASS = ["bg-surface-3", "bg-primary/25", "bg-primary/50", "bg-primary/75", "bg-primary"] as const;
const DAY_FMT = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

function Activity({ weeks, streak }: { weeks: ActivityCell[][]; streak: number }) {
  const cells = weeks.flat().filter((c) => !c.future);
  const active = cells.filter((c) => c.items > 0).length;
  const total = cells.reduce((s, c) => s + c.items, 0);
  return (
    <section>
      <SectionTitle title="Activity" description={`${active} active ${active === 1 ? "day" : "days"} and ${nf.format(total)} answers in the last 12 weeks.`} />
      <Card>
        <div className="flex justify-center">
          <div className="grid grid-flow-col grid-rows-7 gap-[3px]" role="img" aria-label={`Activity: ${active} active days in the last 12 weeks; current streak ${streak} days.`}>
            {weeks.flat().map((c) => (
              <span
                key={c.day}
                title={c.future ? undefined : `${DAY_FMT.format(new Date(`${c.day}T00:00:00Z`))}: ${c.items} ${c.items === 1 ? "answer" : "answers"}`}
                className={cn("size-[15px] rounded-[3px] sm:size-4", c.future ? "bg-transparent" : LEVEL_CLASS[c.level])}
              />
            ))}
          </div>
        </div>
        <div className="mt-3 flex items-center justify-end gap-1.5 text-[0.6875rem] text-muted" aria-hidden>
          Less
          {LEVEL_CLASS.map((cls) => (
            <span key={cls} className={cn("size-3 rounded-[3px]", cls)} />
          ))}
          More
        </div>
      </Card>
    </section>
  );
}
