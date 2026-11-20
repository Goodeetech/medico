"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

const STAGES = [
  "Outlining the topic…",
  "Explaining the mechanisms…",
  "Linking presentation to investigations…",
  "Writing checkpoint questions…",
  "Adding the boss-round case…",
  "Making flashcards…",
  "Final checks…",
];

/** Writes a lesson for this topic on demand, then opens it. */
export function GenerateLesson({ slug }: { slug: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!busy) return;
    const t = setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 9000);
    return () => clearInterval(t);
  }, [busy]);

  const run = async () => {
    setBusy(true);
    setStage(0);
    setError(null);
    try {
      const res = await fetch("/api/lessons/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topicSlug: slug }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Couldn't write this lesson. Please try again.");
      router.push(`/study/${slug}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setBusy(false);
    }
  };

  if (busy) {
    return (
      <div className="flex items-center gap-3 rounded-xl bg-primary-soft px-4 py-3.5 text-sm text-primary-soft-fg ring-1 ring-inset ring-primary/15" role="status" aria-live="polite">
        <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden />
        <div className="min-w-0">
          <p className="font-medium">{STAGES[stage]}</p>
          <p className="text-xs opacity-80">This takes about a minute. You can keep this screen open.</p>
        </div>
      </div>
    );
  }
  return (
    <div>
      <Button size="lg" onClick={run} className="w-full sm:w-auto">
        <Sparkles aria-hidden />
        Write this lesson
      </Button>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
