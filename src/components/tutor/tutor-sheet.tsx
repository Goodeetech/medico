"use client";

import { useEffect, useState } from "react";
import { Loader2, Sparkles, X } from "lucide-react";
import { sectionThreadAction } from "@/app/(app)/tutor/actions";
import { TutorChat, type ChatMessage } from "./tutor-chat";

/**
 * Full-screen tutor over the lesson (no navigation, so lesson progress is kept).
 * Continues the student's previous conversation for this section, if any.
 */
export function TutorSheet({ sectionId, sectionTitle, stuck, onClose }: { sectionId: string; sectionTitle: string; stuck?: boolean; onClose: () => void }) {
  const [loaded, setLoaded] = useState<{ id: string | null; messages: ChatMessage[] } | null>(null);

  useEffect(() => {
    let live = true;
    sectionThreadAction(sectionId)
      .then((t) => live && setLoaded({ id: t?.id ?? null, messages: t?.messages ?? [] }))
      .catch(() => live && setLoaded({ id: null, messages: [] }));
    return () => {
      live = false;
    };
  }, [sectionId]);

  // Lock the page behind the sheet and close on Escape.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const starters = stuck
    ? ["I keep getting this part wrong. Explain it another way", "What am I misunderstanding?", "Walk me through an example"]
    : ["Explain this part more simply", "Why does this happen?", "How would this come up in an exam?"];

  return (
    <div role="dialog" aria-modal="true" aria-label="AI tutor" className="fixed inset-0 z-50 flex h-dvh flex-col bg-background animate-fade-in">
      <header className="shrink-0 border-b border-border bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-2xl items-center gap-3 px-4">
          <span className="flex size-8 items-center justify-center rounded-full bg-primary-soft text-primary">
            <Sparkles className="size-4" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Ask the tutor</p>
            <p className="truncate text-[0.6875rem] text-muted">{sectionTitle}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Back to the lesson" className="-mr-1.5 flex size-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2">
            <X className="size-5" aria-hidden />
          </button>
        </div>
      </header>
      {loaded ? (
        <TutorChat
          threadId={loaded.id}
          sectionId={sectionId}
          initialMessages={loaded.messages}
          autoFocus
          starters={starters}
          emptyHint={
            <p className="text-sm leading-relaxed text-muted">
              {stuck ? "This part has been tricky. Tell me what doesn't make sense, or pick one:" : "Ask about anything in this part. I know what you've just read."}
            </p>
          }
        />
      ) : (
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="size-5 animate-spin text-subtle" aria-hidden />
        </div>
      )}
    </div>
  );
}
