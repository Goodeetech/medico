import type { Metadata } from "next";
import { Suspense } from "react";
import { LearnHeader, SubjectsSkeleton, SubjectsView } from "@/components/views/learn-views";
import { getCurrentUser } from "@/server/auth";
import { listSubjects } from "@/server/repos/curriculum";

export const metadata: Metadata = { title: "Learn" };

export default function LearnPage() {
  return (
    <>
      <LearnHeader />
      <Suspense fallback={<SubjectsSkeleton />}>
        <Subjects />
      </Suspense>
    </>
  );
}

async function Subjects() {
  const user = await getCurrentUser();
  return <SubjectsView subjects={await listSubjects(user.id)} />;
}
