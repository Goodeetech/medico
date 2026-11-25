import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, Presentation } from "lucide-react";
import { SlideUploader } from "@/components/slides/slide-uploader";
import { Card, PageHeader, SectionTitle, Skeleton } from "@/components/ui/primitives";
import { getCurrentUser } from "@/server/auth";
import { listDeckSubjects, listDecks } from "@/server/repos/slides";

export const metadata: Metadata = { title: "Your slides" };
/** Saving a deck writes lesson 1 in the background (about a minute). */
export const maxDuration = 300;

export default function SlidesPage() {
  return (
    <>
      <PageHeader
        eyebrow="Read with me"
        title="Your slides"
        subtitle="Add a lecture deck and MEDICO turns it into short lessons: explained properly, checked as you go, then brought back in your reviews so you never re-read it."
      />
      <Suspense fallback={<Skeleton className="h-40" />}>
        <Uploader />
      </Suspense>
      <Suspense fallback={<Skeleton className="mt-8 h-40" />}>
        <Decks />
      </Suspense>
    </>
  );
}

async function Uploader() {
  const user = await getCurrentUser();
  const { subjects, defaultSlug } = await listDeckSubjects(user.id);
  return <SlideUploader subjects={subjects} defaultSlug={defaultSlug} />;
}

async function Decks() {
  const user = await getCurrentUser();
  const decks = await listDecks(user.id);
  if (decks.length === 0) return null;
  return (
    <section className="mt-8 animate-fade-up">
      <SectionTitle title="Your decks" />
      <Card className="p-0">
        <ul className="divide-y divide-border">
          {decks.map((d) => (
            <li key={d.id}>
              <Link href={`/slides/${d.id}`} className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-surface-2/60">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                  <Presentation className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.9375rem] font-semibold">{d.title}</span>
                  <span className="block text-xs text-muted">
                    {d.subject} · {d.slideCount} slides · {d.partsDone}/{d.parts} {d.parts === 1 ? "lesson" : "lessons"} done
                  </span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-subtle" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}
