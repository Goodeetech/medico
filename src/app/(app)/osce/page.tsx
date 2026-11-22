import type { Metadata } from "next";
import { Suspense } from "react";
import { Timer } from "lucide-react";
import { startStationAction } from "@/app/(focus)/station/actions";
import { Button } from "@/components/ui/button";
import { Badge, Card, PageHeader, Skeleton } from "@/components/ui/primitives";
import { PracticeTabs } from "@/components/views/feature-preview";
import { getCurrentUser } from "@/server/auth";
import { listStationsWithBest } from "@/server/repos/osce";

export const metadata: Metadata = { title: "OSCE" };

export default function OscePage() {
  return (
    <>
      <PageHeader eyebrow="Practice" title="OSCE" subtitle="Timed stations, each marked against its own checklist, including the order you do things in." />
      <PracticeTabs active="osce" />
      <Suspense fallback={<Skeleton className="h-64" />}>
        <Stations />
      </Suspense>
    </>
  );
}

async function Stations() {
  const user = await getCurrentUser();
  const stations = await listStationsWithBest(user.id);
  return (
    <div className="animate-fade-up space-y-3">
      {stations.map((s) => (
        <Card key={s.slug} className="p-0">
          <div className="p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="accent">Examination</Badge>
              <Badge>
                <Timer className="size-3" aria-hidden />
                {s.minutes} min
              </Badge>
              {s.best !== null ? <Badge tone={s.best >= 0.7 ? "success" : "warning"}>Best {Math.round(s.best * 100)}%</Badge> : null}
            </div>
            <h2 className="mt-2.5 text-[1.0625rem] font-semibold leading-snug">{s.title}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">{s.scenario}</p>
          </div>
          <div className="border-t border-border bg-surface-2/40 p-3 sm:p-4">
            <form action={startStationAction}>
              <input type="hidden" name="slug" value={s.slug} />
              <Button type="submit" className="w-full">
                Start station
              </Button>
            </form>
          </div>
        </Card>
      ))}
    </div>
  );
}
