"use client";

import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";
import { TutorChat, type ChatMessage } from "./tutor-chat";

const STARTERS = [
  "Explain the difference between incidence and prevalence",
  "Why does nephrotic syndrome cause oedema?",
  "Test me on the management of severe malaria",
  "How do I present a patient with heart failure?",
];

/** Full-screen tutor conversation (Tutor tab). */
export function AskScreen({ threadId, title, messages }: { threadId: string | null; title: string | null; messages: ChatMessage[] }) {
  return (
    <div className="flex h-dvh flex-col bg-background">
      <header className="shrink-0 border-b border-border bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-2xl items-center gap-3 px-4">
          <Link href="/tutor" aria-label="Back to the tutor" className="-ml-1.5 flex size-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2">
            <ArrowLeft className="size-5" aria-hidden />
          </Link>
          <span className="flex size-8 items-center justify-center rounded-full bg-primary-soft text-primary">
            <Sparkles className="size-4" aria-hidden />
          </span>
          <p className="min-w-0 flex-1 truncate text-sm font-semibold">{title ?? "AI Tutor"}</p>
        </div>
      </header>
      <TutorChat
        threadId={threadId}
        initialMessages={messages}
        autoFocus={!threadId}
        starters={threadId ? [] : STARTERS}
        emptyHint={<p className="text-sm leading-relaxed text-muted">Ask anything from your postings. I know your current posting and what you&apos;ve been forgetting.</p>}
        // Keep the URL in step without navigating (navigation would interrupt the streamed reply).
        onThread={(id) => window.history.replaceState(null, "", `/ask/${id}`)}
      />
    </div>
  );
}
