import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, MessageCircle, PenLine, Sparkles } from "lucide-react";
import { Card, PageHeader, SectionTitle, Skeleton } from "@/components/ui/primitives";
import { getCurrentUser } from "@/server/auth";
import { listThreads } from "@/server/repos/tutor";

export const metadata: Metadata = { title: "AI Tutor" };

export default function TutorPage() {
  return (
    <>
      <PageHeader eyebrow="Ask anything" title="AI Tutor" subtitle="Plain English first, then the proper explanation, the why, and the exam traps. It knows your posting and what you keep forgetting." />
      <Link
        href="/ask"
        className="flex items-center gap-3 rounded-card border border-border bg-surface px-4 py-4 shadow-xs transition-colors hover:border-border-strong"
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <PenLine className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[0.9375rem] font-semibold">Ask a question</span>
          <span className="block text-xs text-muted">Anything you don&apos;t understand, or &quot;test me on…&quot;</span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-subtle" aria-hidden />
      </Link>
      <p className="mt-3 flex items-start gap-2 px-1 text-xs leading-relaxed text-muted">
        <Sparkles className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
        Inside any lesson, tap <span className="font-semibold text-foreground-2">Ask</span> at the top: the tutor then knows exactly what you&apos;re reading.
      </p>
      <Suspense fallback={<Skeleton className="mt-8 h-48" />}>
        <Recent />
      </Suspense>
    </>
  );
}

async function Recent() {
  const user = await getCurrentUser();
  const threads = await listThreads(user.id);
  if (threads.length === 0) return null;
  const fmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
  return (
    <section className="mt-8 animate-fade-up">
      <SectionTitle title="Recent conversations" />
      <Card className="p-0">
        <ul className="divide-y divide-border">
          {threads.map((t) => (
            <li key={t.id}>
              <Link href={`/ask/${t.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2/60">
                <MessageCircle className="size-4 shrink-0 text-subtle" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{t.title}</span>
                  <span className="block truncate text-xs text-muted">
                    {t.topic ? `${t.topic} · ` : ""}
                    {fmt.format(t.updatedAt)}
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
