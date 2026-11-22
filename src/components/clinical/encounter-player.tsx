"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowUp, Check, ClipboardList, FlaskConical, Loader2, MessageCircle, Stethoscope, Timer, X } from "lucide-react";
import { examineAction, investigateAction, sendMessageAction, submitCaseAction } from "@/app/(focus)/case/actions";
import { Button } from "@/components/ui/button";
import { INVESTIGATION_CATALOGUE } from "@/server/clinical/catalogue";
import { cn } from "@/lib/utils";

type Action = { seq: number; kind: string; input: string; output: string };
type Tab = "talk" | "examine" | "tests" | "finish";

const SYSTEMS: { id: string; label: string }[] = [
  { id: "vitals", label: "Vital signs" },
  { id: "general", label: "General inspection" },
  { id: "cardiovascular", label: "Cardiovascular" },
  { id: "respiratory", label: "Respiratory" },
  { id: "abdominal", label: "Abdomen" },
  { id: "neurological", label: "Neurological" },
  { id: "pelvic_rectal", label: "Pelvic / rectal" },
  { id: "other", label: "Other" },
];
const GROUPS = ["Bedside", "Blood", "Microbiology", "Imaging", "Other"] as const;

export function EncounterPlayer({
  encounter,
}: {
  encounter: {
    id: string;
    mode: "learning" | "exam";
    startedAt: string;
    timeLimitS: number | null;
    case: { title: string; brief: string; setting: string; patient: { name: string; age: number; sex: string; occupation: string } };
    actions: Action[];
  };
}) {
  const router = useRouter();
  const [actions, setActions] = useState<Action[]>(encounter.actions);
  const [tab, setTab] = useState<Tab>("talk");
  const [text, setText] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [plan, setPlan] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, startSubmit] = useTransition();
  const endRef = useRef<HTMLDivElement>(null);
  const p = encounter.case.patient;

  const examined = new Map(actions.filter((a) => a.kind === "examine").map((a) => [a.input, a.output]));
  const tested = new Map(actions.filter((a) => a.kind === "investigate").map((a) => [a.input, a.output]));
  const messages = actions.filter((a) => a.kind === "message");

  useEffect(() => {
    if (tab === "talk") endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, tab, busy]);

  const add = (a: Omit<Action, "seq">) => setActions((xs) => [...xs, { ...a, seq: xs.length }]);

  const send = async () => {
    const t = text.trim();
    if (!t || busy) return;
    setText("");
    setError(null);
    setBusy("patient");
    add({ kind: "message", input: t, output: "" });
    try {
      const { reply } = await sendMessageAction({ encounterId: encounter.id, text: t });
      setActions((xs) => xs.map((x, i) => (i === xs.length - 1 ? { ...x, output: reply } : x)));
    } catch {
      setActions((xs) => xs.slice(0, -1));
      setText(t);
      setError("The patient couldn't reply. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  };

  const doExamine = async (system: string) => {
    if (examined.has(system) || busy) return;
    setBusy(`exam:${system}`);
    setError(null);
    try {
      const r = await examineAction({ encounterId: encounter.id, system });
      add({ kind: "examine", input: system, output: r.findings.map((f) => f.finding).join("\n") });
    } catch {
      setError("Couldn't record the examination. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const doTest = async (code: string) => {
    if (tested.has(code) || busy) return;
    setBusy(`test:${code}`);
    setError(null);
    try {
      const r = await investigateAction({ encounterId: encounter.id, code });
      add({ kind: "investigate", input: code, output: r.result });
    } catch {
      setError("Couldn't request that test. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const submit = () => {
    setError(null);
    startSubmit(async () => {
      try {
        await submitCaseAction({ encounterId: encounter.id, diagnosis, plan });
        router.push(`/case/${encounter.id}/result`);
      } catch {
        setError("Couldn't submit for marking. Check your connection and try again.");
      }
    });
  };

  return (
    <div className="flex h-dvh flex-col bg-background">
      <header className="shrink-0 border-b border-border bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-2xl items-center gap-3 px-4">
          <Link href="/clinical" aria-label="Leave case" className="-ml-1.5 flex size-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2">
            <X className="size-5" aria-hidden />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">
              {p.name}, {p.age} · {p.sex === "female" ? "F" : "M"}
            </p>
            <p className="truncate text-[0.6875rem] text-muted">Fictional patient · educational simulation</p>
          </div>
          {encounter.mode === "exam" && encounter.timeLimitS ? (
            <Countdown startedAt={encounter.startedAt} limitS={encounter.timeLimitS} onExpire={submit} />
          ) : null}
        </div>
        <nav className="mx-auto grid max-w-2xl grid-cols-4 gap-1 px-3 pb-2" aria-label="Encounter">
          {(
            [
              ["talk", "Talk", MessageCircle],
              ["examine", "Examine", Stethoscope],
              ["tests", "Tests", FlaskConical],
              ["finish", "Finish", ClipboardList],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              aria-current={tab === id ? "page" : undefined}
              className={cn(
                "flex h-9 items-center justify-center gap-1.5 rounded-lg text-[0.8125rem] font-medium transition-colors",
                tab === id ? "bg-primary-soft text-primary-soft-fg" : "text-muted hover:bg-surface-2",
              )}
            >
              <Icon className="size-4" aria-hidden />
              {label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 overflow-y-auto px-4 py-4">
        {tab === "talk" ? (
          <div className="space-y-3">
            <p className="rounded-xl bg-surface-2 px-3.5 py-2.5 text-xs leading-relaxed text-muted">
              {encounter.case.brief}
            </p>
            {messages.map((m) => (
              <div key={m.seq} className="space-y-3">
                {m.input ? (
                  <div className="flex justify-end">
                    <p className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-3.5 py-2.5 text-[0.9375rem] leading-snug text-primary-foreground">
                      {m.input}
                    </p>
                  </div>
                ) : null}
                {m.output ? (
                  <div className="flex justify-start">
                    <p className="max-w-[85%] rounded-2xl rounded-bl-md border border-border bg-surface px-3.5 py-2.5 text-[0.9375rem] leading-snug shadow-xs">
                      {m.output}
                    </p>
                  </div>
                ) : null}
              </div>
            ))}
            {busy === "patient" ? (
              <div className="flex justify-start">
                <span className="flex items-center gap-1.5 rounded-2xl border border-border bg-surface px-3.5 py-2.5 text-sm text-muted">
                  <Loader2 className="size-3.5 animate-spin" aria-hidden />
                  {p.name.split(" ")[0]} is answering…
                </span>
              </div>
            ) : null}
            <div ref={endRef} />
          </div>
        ) : null}

        {tab === "examine" ? (
          <div>
            <p className="mb-3 text-xs text-muted">Tap a system to examine it. Findings appear below each one.</p>
            <ul className="space-y-2">
              {SYSTEMS.map((s) => {
                const out = examined.get(s.id);
                return (
                  <li key={s.id} className="rounded-xl border border-border bg-surface shadow-xs">
                    <button type="button" onClick={() => doExamine(s.id)} disabled={Boolean(out) || Boolean(busy)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                      <span className="flex-1 text-sm font-semibold">{s.label}</span>
                      {out ? <Check className="size-4 text-success" aria-hidden /> : busy === `exam:${s.id}` ? <Loader2 className="size-4 animate-spin text-muted" aria-hidden /> : <span className="text-xs font-medium text-primary">Examine</span>}
                    </button>
                    {out ? <p className="whitespace-pre-line border-t border-border px-4 py-3 text-sm leading-relaxed text-foreground-2">{out}</p> : null}
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        {tab === "tests" ? (
          <div className="space-y-5">
            {GROUPS.map((g) => (
              <section key={g}>
                <h3 className="mb-2 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-muted">{g}</h3>
                <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
                  {INVESTIGATION_CATALOGUE.filter((i) => i.group === g).map((i) => {
                    const out = tested.get(i.code);
                    return (
                      <li key={i.code}>
                        <button type="button" onClick={() => doTest(i.code)} disabled={Boolean(out) || Boolean(busy)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                          <span className="flex-1 text-sm font-medium">{i.name}</span>
                          {out ? <Check className="size-4 text-success" aria-hidden /> : busy === `test:${i.code}` ? <Loader2 className="size-4 animate-spin text-muted" aria-hidden /> : <span className="text-xs font-medium text-primary">Request</span>}
                        </button>
                        {out ? <p className="bg-surface-2/50 px-4 pb-3 text-sm leading-relaxed text-foreground-2">{out}</p> : null}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        ) : null}

        {tab === "finish" ? (
          <div className="space-y-4">
            <p className="text-sm text-muted">Commit to your answer. You&apos;ll get a score, what you missed and why, and the ideal approach.</p>
            <label className="block">
              <span className="text-sm font-semibold">Diagnosis and differentials</span>
              <textarea value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} rows={4} placeholder="Most likely diagnosis, then your differentials and why" className="mt-1.5 w-full rounded-control border border-border bg-surface px-3 py-2.5 text-[0.9375rem] shadow-xs focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary/15" />
            </label>
            <label className="block">
              <span className="text-sm font-semibold">Management plan</span>
              <textarea value={plan} onChange={(e) => setPlan(e.target.value)} rows={6} placeholder="Immediate steps, investigations still needed, treatment principles, who you'd involve" className="mt-1.5 w-full rounded-control border border-border bg-surface px-3 py-2.5 text-[0.9375rem] shadow-xs focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary/15" />
            </label>
            <Button size="lg" className="w-full" onClick={submit} disabled={submitting || (!diagnosis.trim() && !plan.trim())}>
              {submitting ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden /> Examiner is marking…
                </>
              ) : (
                "Submit for marking"
              )}
            </Button>
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="mt-4 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
            {error}
          </p>
        ) : null}
      </main>

      {tab === "talk" ? (
        <form
          className="pb-safe shrink-0 border-t border-border bg-background"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <div className="mx-auto flex max-w-2xl items-end gap-2 px-4 py-3">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send();
                }
              }}
              rows={1}
              maxLength={600}
              placeholder="Ask the patient…"
              aria-label="Message to the patient"
              className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border border-border bg-surface px-4 py-2.5 text-[0.9375rem] shadow-xs focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary/15"
            />
            <button type="submit" disabled={!text.trim() || Boolean(busy)} aria-label="Send" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xs disabled:opacity-40">
              <ArrowUp className="size-5" aria-hidden />
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}

function Countdown({ startedAt, limitS, onExpire }: { startedAt: string; limitS: number; onExpire: () => void }) {
  const [left, setLeft] = useState(limitS);
  const fired = useRef(false);
  useEffect(() => {
    const end = new Date(startedAt).getTime() + limitS * 1000;
    const tick = () => {
      const s = Math.max(0, Math.round((end - Date.now()) / 1000));
      setLeft(s);
      if (s === 0 && !fired.current) {
        fired.current = true;
        onExpire();
      }
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [startedAt, limitS, onExpire]);
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  return (
    <span className={cn("flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold tabular-nums", left < 120 ? "bg-danger-soft text-danger" : "bg-surface-2 text-foreground")}>
      <Timer className="size-4" aria-hidden />
      {mm}:{ss}
    </span>
  );
}
