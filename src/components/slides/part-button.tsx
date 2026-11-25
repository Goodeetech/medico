"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Opens one lesson of a deck, writing it first if needed (about a minute, once). */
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
  /** The student tapped while the lesson was being written: open it as soon as it is ready. */
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Waiting is over if the background writing failed; the button then offers a retry. */
  const waitFailed = waiting && status === "failed";
  const isWaiting = waiting && !waitFailed;
  const shownError = error ?? (waitFailed ? "Couldn't write this lesson. Please try again." : null);
  const href = `/deck/${deckId}/${partNo}`;
  const variant = primary ? "primary" : "secondary";

  // While waiting, re-check the deck every few seconds; the server re-renders this with the new status.
  useEffect(() => {
    if (!waiting) return;
    if (status === "ready") {
      router.push(href);
      return;
    }
    if (status === "failed") return;
    const t = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(t);
  }, [waiting, status, href, router]);

  if (status === "ready") {
    return (
      <Link href={href} className={cn(buttonVariants({ variant, size: "lg" }), "w-full sm:w-auto")}>
        {done ? "Go over it again" : started ? "Continue" : "Study this lesson"}
      </Link>
    );
  }

  const write = async () => {
    setBusy(true);
    setWaiting(false);
    setError(null);
    try {
      const res = await fetch(`/api/decks/${deckId}/parts/${partNo}`, { method: "POST" });
      const body = (await res.json().catch(() => ({}))) as { status?: string; error?: string };
      if (!res.ok) throw new Error(body.error ?? "Couldn't write this lesson. Please try again.");
      if (body.status === "busy") {
        // Already being written in the background: wait for it, then open it.
        setWaiting(true);
        return;
      }
      router.push(href);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't write this lesson. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full sm:w-auto">
      <Button variant={variant} size="lg" className="w-full sm:w-auto" onClick={status === "generating" ? () => setWaiting(true) : write} disabled={busy || isWaiting}>
        {busy || isWaiting ? <Loader2 className="animate-spin" aria-hidden /> : null}
        {busy || isWaiting ? "Writing your lesson…" : status === "failed" ? "Try again" : status === "generating" ? "Being written: open when ready" : "Start this lesson"}
      </Button>
      {isWaiting ? <p className="mt-2 text-xs text-muted">It opens by itself when it&apos;s ready.</p> : null}
      {shownError ? (
        <p role="alert" className="mt-2 text-xs text-danger">
          {shownError}
        </p>
      ) : null}
    </div>
  );
}
