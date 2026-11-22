import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { EncounterPlayer } from "@/components/clinical/encounter-player";
import { getCurrentUser } from "@/server/auth";
import { getEncounterView } from "@/server/repos/clinical";

export const metadata: Metadata = { title: "Clinical case" };
/** Submitting runs the examiner (one model call): allow time for it. */
export const maxDuration = 120;

export default function CasePage({ params }: PageProps<"/case/[id]">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-2xl px-4 pt-20">
          <div className="h-40 animate-pulse rounded-card bg-surface-3" />
        </div>
      }
    >
      <Case params={params} />
    </Suspense>
  );
}

async function Case({ params }: { params: PageProps<"/case/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const user = await getCurrentUser();
  const view = await getEncounterView(user.id, id).catch(() => null);
  if (!view) notFound();
  if (view.status === "scored") redirect(`/case/${id}/result`);
  return <EncounterPlayer encounter={view} />;
}
