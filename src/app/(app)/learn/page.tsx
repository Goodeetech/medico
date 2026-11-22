import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, Presentation } from "lucide-react";
import { LearnHeader, SubjectsSkeleton, SubjectsView } from "@/components/views/learn-views";
import { getCurrentUser } from "@/server/auth";
import { listSubjects } from "@/server/repos/curriculum";

export const metadata: Metadata = { title: "Learn" };

export default function LearnPage() {
  return (
    <>
      <LearnHeader />
      <Link
        href="/slides"
        className="mb-6 flex items-center gap-3 rounded-card border border-primary/20 bg-primary-soft/50 px-4 py-3.5 transition-colors hover:bg-primary-soft sm:mb-8"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Presentation className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[0.9375rem] font-semibold">Study your own slides</span>
          <span className="block text-xs text-muted">Add a lecture deck; MEDICO takes you through it part by part.</span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-subtle" aria-hidden />
      </Link>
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
