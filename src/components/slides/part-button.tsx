"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Opens a part, writing its lesson first if needed (about a minute, once). */
export function PartButton({
  deckId,
  partNo,
  status,
  done,
  started,
  primary,
}: {
  deckId: string;
  partNo: number;
  status: "pending" | "generating" | "ready" | "failed";
  done: boolean;
  started: boolean;
  primary: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const href = `/deck/${deckId}/${partNo}`;
  const variant = primary ? "primary" : "secondary";

  if (status === "ready") {
    return (
      <Link href={href} className={cn(buttonVariants({ variant, size: "lg" }), "w-full sm:w-auto")}>
        {done ? "Go over it again" : started ? "Continue" : "Study this part"}
      </Link>
    );
  }

  const write = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/decks/${deckId}/parts/${partNo}`, { method: "POST" });
      const body = (await res.json().catch(() => ({}))) as { status?: string; error?: string };
      if (!res.ok) throw new Error(body.error ?? "Couldn't write this part. Please try again.");
      if (body.status === "busy") {
        setError("This part is already being written. Give it a minute, then refresh.");
        return;
      }
      router.push(href);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't write this part. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full sm:w-auto">
      <Button variant={variant} size="lg" className="w-full sm:w-auto" onClick={write} disabled={busy}>
        {busy ? <Loader2 className="animate-spin" aria-hidden /> : null}
        {busy ? "Writing your lesson… (about a minute)" : status === "failed" ? "Try again" : "Start this part"}
      </Button>
      {error ? (
        <p role="alert" className="mt-2 text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
