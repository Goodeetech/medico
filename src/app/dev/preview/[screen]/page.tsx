import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { PageHeader } from "@/components/ui/primitives";
import { HomeView } from "@/components/views/home-view";
import { BackLink, LearnHeader, SubjectView, SubjectsView, TopicView } from "@/components/views/learn-views";
import { ClinicalView, LibraryView, OsceView, ProgressView, ReviewView, TutorView } from "@/components/views/module-views";
import { AppearanceSection, SettingsView } from "@/components/views/settings-view";
import { LessonPlayer } from "@/components/learning/lesson-player";
import { ProgressView as ProgressScreen } from "@/components/progress/progress-view";
import { SAMPLE_LESSONS } from "@/server/content/sample-lessons";
import * as fx from "../fixtures";
import * as pfx from "../progress-fixtures";
import * as efx from "../exam-fixtures";
import { FigureProbe } from "../figure-probe";
import { SlideUploader } from "@/components/slides/slide-uploader";
import { ExamPlayer } from "@/components/exam/exam-player";
import { ExamResultView } from "@/components/exam/exam-result-view";
import { WeeklyExamCard } from "@/components/exam/weekly-exam-card";

/**
 * DEV-ONLY design preview: renders every app screen inside the real shell with fixture data,
 * so the UI can be reviewed without a database or sign-in. Returns 404 in production.
 */
export const metadata: Metadata = { title: "Design preview", robots: { index: false } };

const SCREENS: Record<string, { path: string; render: () => React.ReactNode }> = {
  home: { path: "/", render: () => <HomeView {...fx.homeSetUp} /> },
  "home-new": { path: "/", render: () => <HomeView {...fx.homeNew} /> },
  learn: {
    path: "/learn",
    render: () => (
      <>
        <LearnHeader />
        <SubjectsView subjects={fx.subjects} />
      </>
    ),
  },
  subject: {
    path: "/learn/medicine",
    render: () => (
      <>
        <BackLink href="/learn">Learn</BackLink>
        <SubjectView data={fx.subjectDetail} />
      </>
    ),
  },
  topic: {
    path: "/learn/topic/heart-failure",
    render: () => (
      <>
        <BackLink href="/learn/medicine">Medicine</BackLink>
        <TopicView data={fx.topicDetail} />
      </>
    ),
  },
  review: { path: "/review", render: () => <ReviewView /> },
  clinical: { path: "/clinical", render: () => <ClinicalView /> },
  osce: { path: "/osce", render: () => <OsceView /> },
  tutor: { path: "/tutor", render: () => <TutorView /> },
  progress: { path: "/progress", render: () => <ProgressView /> },
  "slides-upload": {
    path: "/learn",
    render: () => (
      <>
        <PageHeader eyebrow="Read with me" title="Your slides" subtitle="Add a lecture deck and MEDICO turns it into short lessons." />
        <SlideUploader subjects={[{ slug: "community-medicine", name: "Community Medicine" }, { slug: "medicine", name: "Medicine" }]} defaultSlug="community-medicine" />
      </>
    ),
  },
  "exam-cards": {
    path: "/review",
    render: () => (
      <div className="space-y-3">
        {efx.cardStates.map((st) => (
          <WeeklyExamCard key={st.state} status={st} />
        ))}
      </div>
    ),
  },
  "progress-data": {
    path: "/progress",
    render: () => (
      <>
        <PageHeader eyebrow="Insights" title="Progress" subtitle="What you know and what you can do, tracked separately and only from real evidence." />
        <ProgressScreen data={pfx.progress} />
      </>
    ),
  },
  "progress-empty": {
    path: "/progress",
    render: () => (
      <>
        <PageHeader eyebrow="Insights" title="Progress" subtitle="What you know and what you can do, tracked separately and only from real evidence." />
        <ProgressScreen data={pfx.progressEmpty} />
      </>
    ),
  },
  library: { path: "/library", render: () => <LibraryView /> },
  settings: {
    path: "/settings",
    render: () => (
      <>
        <PageHeader title="Settings" subtitle="Your postings and exam dates drive what MEDICO plans for you." />
        <AppearanceSection />
        <SettingsView {...fx.settings} />
      </>
    ),
  },
};

/** Sample lesson rendered in the real player (submitting is disabled here: no session). */
function samplePlayer(slug: string) {
  const l = SAMPLE_LESSONS.find((x) => x.topicSlug === slug)!;
  const q = (prefix: string) => (c: (typeof l.boss)[number], j: number) => ({
    id: `${prefix}-${j}`,
    tier: c.tier,
    stem: c.stem,
    explanation: c.explanation,
    options: c.options.map((o, k) => ({ id: `${prefix}-${j}-${k}`, label: String.fromCharCode(65 + k), text: o.text, isCorrect: Boolean(o.correct), rationale: o.rationale })),
  });
  return (
    <LessonPlayer
      topic={{ id: "preview", slug, title: "Heart failure", subjectName: "Medicine" }}
      lessonId="preview"
      gate={{ status: "none", dueAt: null }}
      teachBack={{ prompt: "Explain heart failure in your own words.", passed: false }}
      intro={l.intro}
      sections={l.sections.map((s, i) => ({
        id: `s${i}`,
        seq: i,
        kind: s.kind,
        title: s.title,
        bodyMd: s.body,
        status: i === 0 ? ("passed" as const) : i === 1 ? ("open" as const) : ("locked" as const),
        attempts: 0,
        checkpoint: s.checkpoint.map(q(`s${i}`)),
        sources: [],
      }))}
      boss={l.boss.map(q("boss"))}
    />
  );
}

const FOCUS_SCREENS: Record<string, () => React.ReactNode> = {
  study: () => samplePlayer("heart-failure"),
  exam: () => <ExamPlayer examId="00000000-0000-0000-0000-000000000000" secondsLeft={1140} questions={efx.paper} saved={{ [efx.paper[0].id]: efx.paper[0].options[1].id, [efx.paper[1].id]: efx.paper[1].options[0].id }} />,
  "exam-result": () => <ExamResultView r={efx.result} />,
  "figure-probe": () => <FigureProbe />,
};

export function generateStaticParams() {
  return [...Object.keys(SCREENS), ...Object.keys(FOCUS_SCREENS)].map((screen) => ({ screen }));
}

export default function PreviewPage({ params }: PageProps<"/dev/preview/[screen]">) {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <Suspense fallback={null}>
      <PreviewScreen params={params} />
    </Suspense>
  );
}

async function PreviewScreen({ params }: { params: PageProps<"/dev/preview/[screen]">["params"] }) {
  const { screen } = await params;
  if (FOCUS_SCREENS[screen]) return FOCUS_SCREENS[screen]();
  const entry = SCREENS[screen];
  if (!entry) notFound();
  return <AppShell pathname={entry.path}>{entry.render()}</AppShell>;
}
