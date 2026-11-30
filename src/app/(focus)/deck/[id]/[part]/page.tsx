import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { Suspense } from "react";
import { LessonPlayer } from "@/components/learning/lesson-player";
import { getCurrentUser } from "@/server/auth";
import { lessonGateState } from "@/server/repos/lesson-gates";
import { getDeckPartPlayer } from "@/server/repos/slides";
import { prewriteDeckPart } from "@/server/slides/generator";
import { latestTeachBack, teachBackPrompt } from "@/server/tutor/teach-back";

export const metadata: Metadata = { title: "Read with me" };
/** The next lesson is written in the background while this one is studied. */
export const maxDuration = 300;

export default function DeckPartPage({ params }: PageProps<"/deck/[id]/[part]">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-2xl px-4 pt-20">
          <div className="h-40 animate-pulse rounded-card bg-surface-3" />
        </div>
      }
    >
      <Part params={params} />
    </Suspense>
  );
}

async function Part({ params }: { params: PageProps<"/deck/[id]/[part]">["params"] }) {
  const { id, part } = await params;
  const partNo = Number(part);
  if (!/^[0-9a-f-]{36}$/.test(id) || !Number.isInteger(partNo) || partNo < 1) notFound();
  const user = await getCurrentUser();
  const data = await getDeckPartPlayer(user.id, id, partNo);
  if (!data) notFound();
  const next = partNo < data.deck.parts ? partNo + 1 : null;
  // Nobody waits for this one (they're studying lesson N), so the cheaper single-call writer is used.
  if (next) after(() => prewriteDeckPart(user.id, id, next, { fast: false }));
  const [tb, gate] = await Promise.all([latestTeachBack(user.id, data.lessonId), lessonGateState(user.id, data.lessonId)]);
  return (
    <LessonPlayer
      topic={{ id: data.topicId, slug: "", title: data.title, subjectName: data.deck.subject }}
      lessonId={data.lessonId}
      gate={gate}
      teachBack={{ prompt: teachBackPrompt(data.title, data.sections.map((s) => s.title)), passed: Boolean(tb?.passed) }}
      intro={data.intro}
      sections={data.sections}
      boss={data.boss}
      closeHref={`/slides/${id}`}
      label={data.deck.parts > 1 ? `${data.deck.title} (${partNo}/${data.deck.parts})` : data.deck.title}
      doneLinks={[
        next ? { href: `/slides/${id}`, label: `Next: lesson ${next}` } : { href: "/round", label: "Start a review round" },
        { href: `/slides/${id}`, label: "Back to the deck" },
      ].filter((l, i, a) => a.findIndex((x) => x.label === l.label) === i)}
    />
  );
}
