import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LessonPlayer } from "@/components/learning/lesson-player";
import { getCurrentUser } from "@/server/auth";
import { getLessonPlayer } from "@/server/repos/learning";
import { lessonGateState } from "@/server/repos/lesson-gates";
import { latestTeachBack, teachBackPrompt } from "@/server/tutor/teach-back";

export const metadata: Metadata = { title: "Study" };

export default function StudyPage({ params }: PageProps<"/study/[slug]">) {
  return (
    <Suspense fallback={<PlayerSkeleton />}>
      <Study params={params} />
    </Suspense>
  );
}

async function Study({ params }: { params: PageProps<"/study/[slug]">["params"] }) {
  const { slug } = await params;
  const user = await getCurrentUser();
  const data = await getLessonPlayer(user.id, slug);
  if (!data?.lesson) notFound();
  const [tb, gate] = await Promise.all([latestTeachBack(user.id, data.lesson.id), lessonGateState(user.id, data.lesson.id)]);
  return (
    <LessonPlayer
      topic={{ id: data.topic.id, slug: data.topic.slug, title: data.topic.title, subjectName: data.topic.subjectName }}
      lessonId={data.lesson.id}
      gate={gate}
      teachBack={{ prompt: teachBackPrompt(data.topic.title, data.sections.map((s) => s.title)), passed: Boolean(tb?.passed) }}
      intro={data.lesson.intro}
      sections={data.sections}
      boss={data.boss}
    />
  );
}

function PlayerSkeleton() {
  return (
    <div className="mx-auto max-w-2xl px-4 pt-20" aria-busy>
      <div className="h-3 w-40 animate-pulse rounded bg-surface-3" />
      <div className="mt-4 h-8 w-3/4 animate-pulse rounded-lg bg-surface-3" />
      <div className="mt-6 space-y-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-4 animate-pulse rounded bg-surface-3" style={{ width: `${92 - i * 7}%` }} />
        ))}
      </div>
    </div>
  );
}
