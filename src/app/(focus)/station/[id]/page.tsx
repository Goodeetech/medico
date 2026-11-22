import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { StationPlayer } from "@/components/osce/station-player";
import { getCurrentUser } from "@/server/auth";
import { getAttemptView } from "@/server/repos/osce";

export const metadata: Metadata = { title: "OSCE station" };
/** Submitting runs the examiner (one model call). */
export const maxDuration = 120;

export default function StationPage({ params }: PageProps<"/station/[id]">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-2xl px-4 pt-20">
          <div className="h-40 animate-pulse rounded-card bg-surface-3" />
        </div>
      }
    >
      <Station params={params} />
    </Suspense>
  );
}

async function Station({ params }: { params: PageProps<"/station/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const user = await getCurrentUser();
  const view = await getAttemptView(user.id, id).catch(() => null);
  if (!view) notFound();
  if (view.status === "scored") redirect(`/station/${id}/result`);
  return <StationPlayer attempt={view} />;
}
