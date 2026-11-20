import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/primitives";
import { BackLink, TopicView } from "@/components/views/learn-views";
import { getCurrentUser } from "@/server/auth";
import { getTopic } from "@/server/repos/curriculum";
import { getLessonPlayer } from "@/server/repos/learning";

export default function TopicPage({ params }: PageProps<"/learn/topic/[slug]">) {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <TopicContent params={params} />
    </Suspense>
  );
}

async function TopicContent({ params }: { params: PageProps<"/learn/topic/[slug]">["params"] }) {
  const { slug } = await params;
  const user = await getCurrentUser();
  const [data, player] = await Promise.all([getTopic(user.id, slug), getLessonPlayer(user.id, slug)]);
  if (!data) notFound();
  const lesson = player?.lesson ? { sections: player.sections.map((s) => ({ title: s.title, status: s.status })) } : null;
  return (
    <>
      <BackLink href={`/learn/${data.topic.subjectSlug}`}>{data.topic.subjectName}</BackLink>
      <TopicView data={data} lesson={lesson} />
    </>
  );
}
