import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader, Skeleton } from "@/components/ui/primitives";
import { AppearanceSection, SettingsView } from "@/components/views/settings-view";
import { getCurrentUser } from "@/server/auth";
import { listSubjectOptions } from "@/server/repos/curriculum";
import { getOrCreateProfile, listExams, listPostingsForUser } from "@/server/repos/profile";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" subtitle="Your postings and exam dates drive what MEDICO plans for you." />
      <div>
        <AppearanceSection />
        <Suspense fallback={<Skeleton className="mt-8 h-96" />}>
          <SettingsContent />
        </Suspense>
      </div>
    </>
  );
}

async function SettingsContent() {
  const user = await getCurrentUser();
  const [profile, postings, exams, subjects] = await Promise.all([
    getOrCreateProfile(user.id),
    listPostingsForUser(user.id),
    listExams(user.id),
    listSubjectOptions(user.id),
  ]);
  return <SettingsView email={user.email} profile={profile} postings={postings} exams={exams} subjects={subjects} />;
}
