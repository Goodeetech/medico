import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/primitives";
import { BackLink, SubjectView } from "@/components/views/learn-views";
import { getCurrentUser } from "@/server/auth";
import { getSubjectWithTopics } from "@/server/repos/curriculum";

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
  return <SubjectView data={data} />;
}
