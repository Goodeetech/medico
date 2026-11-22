import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/primitives";
import { BackLink, SubjectView } from "@/components/views/learn-views";
import { getCurrentUser } from "@/server/auth";
import { TOPIC_RELATIONS } from "@/server/curriculum/seed-data";
import { topologicalOrder } from "@/server/learning/gates";
import { getSubjectWithTopics } from "@/server/repos/curriculum";
import { listTopicStates } from "@/server/repos/learning";

export default function SubjectPage({ params }: PageProps<"/learn/[subject]">) {
  return (
    <>
      <BackLink href="/learn">Learn</BackLink>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <SubjectContent params={params} />
      </Suspense>
    </>
  );
}

async function SubjectContent({ params }: { params: PageProps<"/learn/[subject]">["params"] }) {
  const { subject: slug } = await params;
  const user = await getCurrentUser();
  const data = await getSubjectWithTopics(user.id, slug);
  if (!data) notFound();
  const stateMap = await listTopicStates(user.id);

  // Study order = prerequisites first (topological), then curriculum order.
  const slugs = data.specialties.flatMap((sp) => sp.topics.map((t) => t.topicSlug).filter((x): x is string => Boolean(x)));
  const inSubject = new Set(slugs);
  const edges = TOPIC_RELATIONS.filter(([a, b, kind]) => kind === "prerequisite" && inSubject.has(a) && inSubject.has(b)).map(([a, b]) => [a, b] as const);
  const order = topologicalOrder(slugs, edges);
  const stateOf = (s: string) => stateMap.get(s)?.state ?? "no_lesson";
  const recommended =
    order.find((s) => stateOf(s) === "in_progress") ?? order.find((s) => stateOf(s) === "ready") ?? order.find((s) => stateOf(s) === "no_lesson") ?? null;

  return <SubjectView data={data} states={Object.fromEntries(stateMap)} recommended={recommended} />;
}
