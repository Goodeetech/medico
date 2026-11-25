import type { Metadata } from "next";
import { Suspense } from "react";
import { ProgressView } from "@/components/progress/progress-view";
import { PageHeader, Skeleton } from "@/components/ui/primitives";
import { getCurrentUser } from "@/server/auth";
import { getProgress } from "@/server/repos/progress";

export const metadata: Metadata = { title: "Progress" };

export default function ProgressPage() {
  return (
    <>
      <PageHeader eyebrow="Insights" title="Progress" subtitle="What you know and what you can do, tracked separately and only from real evidence." />
      <Suspense fallback={<ProgressSkeleton />}>
        <Progress />
      </Suspense>
    </>
  );
}

async function Progress() {
  const user = await getCurrentUser();
  return <ProgressView data={await getProgress(user.id)} />;
}

function ProgressSkeleton() {
  return (
    <div className="space-y-6" aria-busy>
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}
