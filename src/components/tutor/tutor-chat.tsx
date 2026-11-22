"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, Sparkles, Square } from "lucide-react";
import { RichText } from "@/components/learning/rich-text";
import { cn } from "@/lib/utils";

export type ChatMessage = { role: "user" | "assistant"; content: string };

const DEFAULT_SUGGESTIONS = ["Explain it more simply", "Give me a clinical example", "Test me on this"];

/**
 * Tutor conversation with streamed replies. Owns the input and the message list; the thread id is
 * created by the server on the first question and reported through `onThread`.
 */
export function TutorChat({
  threadId: initialThreadId,
  sectionId,
  initialMessages = [],
  suggestions = DEFAULT_SUGGESTIONS,
  emptyHint,
  starters = [],
  onThread,
  autoFocus,
}: {
  threadId?: string | null;
  sectionId?: string;
  initialMessages?: ChatMessage[];
  suggestions?: string[];
  /** Shown above the starter questions while the conversation is empty. */
  emptyHint?: React.ReactNode;
  /** One-tap first questions for an empty conversation. */
  starters?: string[];
  onThread?: (id: string) => void;
  autoFocus?: boolean;
}) {
  const [threadId, setThreadId] = useState(initialThreadId ?? null);
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [text, setText] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);
  useEffect(() => {
    if (autoFocus) inputRef.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  const send = async (raw: string) => {
    const message = raw.trim();
    if (!message || streaming) return;
    setText("");
    setError(null);
    setStreaming(true);
    setMessages((m) => [...m, { role: "user", content: message }, { role: "assistant", content: "" }]);
    const ctl = new AbortController();
    abort.current = ctl;
    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, ...(threadId ? { threadId } : sectionId ? { sectionId } : {}) }),
        signal: ctl.signal,
      });
      if (!res.ok || !res.body) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "The tutor couldn't answer. Try again.");
      }
      const id = res.headers.get("X-Thread-Id");
      if (id && id !== threadId) {
        setThreadId(id);
        onThread?.(id);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setMessages((m) => {
          const last = m[m.length - 1];
          return [...m.slice(0, -1), { ...last, content: last.content + chunk }];
        });
      }
    } catch (err) {
      if (ctl.signal.aborted) return;
      setMessages((m) => (m[m.length - 1]?.content ? m : m.slice(0, -2)));
      setText(message);
      setError(err instanceof Error ? err.message : "The tutor couldn't answer. Try again.");
    } finally {
      setStreaming(false);
      abort.current = null;
    }
  };

  const stop = () => {
    abort.current?.abort();
    setStreaming(false);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4" aria-live="polite">
        <div className="mx-auto max-w-2xl space-y-4">
          {messages.length === 0 ? (
            <div className="space-y-3 pt-2">
              {emptyHint}
              {starters.length ? (
                <div className="flex flex-col items-start gap-2">
                  {starters.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => send(s)}
                      className="rounded-full border border-primary/25 bg-primary-soft/50 px-3.5 py-2 text-left text-[0.8125rem] font-medium text-primary-soft-fg hover:bg-primary-soft"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
          {messages.map((m, i) =>
            m.role === "user" ? (
              <div key={i} className="flex justify-end">
                <p className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-primary px-3.5 py-2.5 text-[0.9375rem] leading-snug text-primary-foreground">{m.content}</p>
              </div>
            ) : (
              <div key={i} className="flex gap-2.5">
                <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                  <Sparkles className="size-3.5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1 text-[0.9375rem]">
                  {m.content ? (
                    <RichText text={m.content} />
                  ) : (
                    <span className="inline-flex gap-1 py-2" aria-label="Thinking">
                      {[0, 1, 2].map((d) => (
                        <span key={d} className="size-1.5 animate-pulse rounded-full bg-subtle" style={{ animationDelay: `${d * 150}ms` }} />
                      ))}
                    </span>
                  )}
                </div>
              </div>
            ),
          )}
          {error ? (
            <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
              {error}
            </p>
          ) : null}
          <div ref={endRef} />
        </div>
      </div>

      <div className="pb-safe shrink-0 border-t border-border bg-background">
        <div className="mx-auto max-w-2xl px-4 pt-2.5">
          {!streaming && messages.length > 0 ? (
            <div className="-mx-4 mb-2 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => send(s)}
                  className="shrink-0 rounded-full border border-border bg-surface px-3 py-1.5 text-[0.8125rem] font-medium text-foreground-2 shadow-xs hover:border-border-strong"
                >
                  {s}
                </button>
              ))}
            </div>
          ) : null}
          <form
            className="flex items-end gap-2 pb-3"
            onSubmit={(e) => {
              e.preventDefault();
              void send(text);
            }}
          >
            <textarea
              ref={inputRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void send(text);
                }
              }}
              rows={1}
              maxLength={2000}
              placeholder="Ask anything about this…"
              aria-label="Ask the tutor"
              className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border border-border bg-surface px-4 py-2.5 text-[0.9375rem] shadow-xs focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary/15"
            />
            {streaming ? (
              <button type="button" onClick={stop} aria-label="Stop" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-foreground text-background">
                <Square className="size-4" fill="currentColor" aria-hidden />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!text.trim()}
                aria-label="Send"
                className={cn("flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xs disabled:opacity-40")}
              >
                <ArrowUp className="size-5" aria-hidden />
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
