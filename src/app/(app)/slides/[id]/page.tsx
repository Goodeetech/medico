import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, Check } from "lucide-react";
import { PartButton } from "@/components/slides/part-button";
import { Badge, Card, Meter, PageHeader, Skeleton } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { getCurrentUser } from "@/server/auth";
import { getDeck } from "@/server/repos/slides";

export const metadata: Metadata = { title: "Slide deck" };

export default function DeckPage({ params }: PageProps<"/slides/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-72" />}>
      <Deck params={params} />
    </Suspense>
  );
}

async function Deck({ params }: { params: PageProps<"/slides/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const user = await getCurrentUser();
  const deck = await getDeck(user.id, id);
  if (!deck) notFound();
  const firstUnfinished = deck.parts.find((p) => !p.progress || p.progress.total === 0 || p.progress.passed < p.progress.total)?.partNo;

  return (
    <div className="animate-fade-up">
      <Link href="/slides" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden />
        Your slides
      </Link>
      <PageHeader eyebrow={deck.subject} title={deck.title} subtitle={`${deck.slideCount} slides in ${deck.parts.length} ${deck.parts.length === 1 ? "lesson" : "lessons"}. Each lesson is written the first time you open it.`} />
      <ol className="space-y-2.5">
        {deck.parts.map((p) => {
          const done = p.progress && p.progress.total > 0 && p.progress.passed === p.progress.total;
          return (
            <li key={p.partNo}>
              <Card className={cn("flex flex-col gap-3 sm:flex-row sm:items-center", p.partNo === firstUnfinished && "ring-1 ring-primary/30")}>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">Lesson {p.partNo}</span>
                    <Badge>
                      Slides {p.slideFrom}–{p.slideTo}
                    </Badge>
                    {done ? (
                      <Badge tone="success">
                        <Check className="size-3" aria-hidden />
                        Done
                      </Badge>
                    ) : null}
                  </div>
                  <p className="mt-1.5 text-[0.9375rem] font-semibold leading-snug">{p.title ?? p.preview ?? "Not written yet"}</p>
                  {p.topic ? <p className="mt-0.5 text-xs text-muted">Filed under {p.topic}</p> : null}
                  {p.progress && p.progress.total > 0 && !done ? <Meter value={p.progress.passed / p.progress.total} className="mt-2.5" /> : null}
                </div>
                <PartButton deckId={deck.id} partNo={p.partNo} status={p.status} done={Boolean(done)} started={Boolean(p.progress?.passed)} primary={p.partNo === firstUnfinished} />
              </Card>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
