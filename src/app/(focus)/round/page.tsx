import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CheckCircle2 } from "lucide-react";
import { ReviewRound } from "@/components/learning/review-round";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/server/auth";
import { getDueItems } from "@/server/repos/learning";

export const metadata: Metadata = { title: "Review round" };

/** `?size=5` is the 2-minute rapid round from Home; default is a fuller review round. */
export default function RoundPage({ searchParams }: PageProps<"/round">) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-2xl px-4 pt-20"><div className="h-40 animate-pulse rounded-card bg-surface-3" /></div>}>
      <Round searchParams={searchParams} />
    </Suspense>
  );
}

async function Round({ searchParams }: { searchParams: PageProps<"/round">["searchParams"] }) {
  const sp = await searchParams;
  const size = Math.min(30, Math.max(1, Number(sp.size) || 15));
  const user = await getCurrentUser();
  const items = await getDueItems(user.id, size);
  if (items.length === 0) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
        <CheckCircle2 className="size-12 text-success" aria-hidden />
        <h1 className="mt-5 text-xl font-semibold">You&apos;re all caught up</h1>
        <p className="mt-2 max-w-sm text-[0.9375rem] leading-relaxed text-muted">
          Nothing is due right now. Learn a new part of a topic and its questions will come back here on schedule.
        </p>
        <Button asChild size="lg" className="mt-8">
          <Link href="/learn">Learn something new</Link>
        </Button>
      </main>
    );
  }
  return <ReviewRound items={items} title={size <= 5 ? "Rapid round" : "Review round"} />;
}
