import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { PageHeader } from "@/components/ui/primitives";
import { HomeView } from "@/components/views/home-view";
import { BackLink, LearnHeader, SubjectView, SubjectsView, TopicView } from "@/components/views/learn-views";
import { ClinicalView, LibraryView, OsceView, ProgressView, ReviewView, TutorView } from "@/components/views/module-views";
import { AppearanceSection, SettingsView } from "@/components/views/settings-view";
import * as fx from "../fixtures";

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

export function generateStaticParams() {
  return Object.keys(SCREENS).map((screen) => ({ screen }));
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
  const entry = SCREENS[screen];
  if (!entry) notFound();
  return <AppShell pathname={entry.path}>{entry.render()}</AppShell>;
}
