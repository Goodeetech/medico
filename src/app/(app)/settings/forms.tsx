"use client";

import { useActionState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { createExam, saveProfile, savePosting, type ActionResult } from "./actions";

const initial: ActionResult = { ok: false };

function Status({ state }: { state: ActionResult }) {
  if (!state.message) return null;
  return (
    <p
      role={state.ok ? "status" : "alert"}
      className={cn("flex items-center gap-1 text-[0.8125rem] font-medium animate-fade-in", state.ok ? "text-success" : "text-danger")}
    >
      {state.ok ? <Check className="size-4" aria-hidden /> : null}
      {state.message}
    </p>
  );
}

export function ProfileForm({
  profile,
}: {
  profile: { displayName: string | null; institution: string | null; dailyGoalMinutes: number; aiMonthlyBudgetUsd: string };
}) {
  const [state, action, pending] = useActionState(saveProfile, initial);
  return (
    <form action={action} className="grid grid-cols-2 gap-x-3 gap-y-4 sm:gap-x-4 sm:gap-y-5">
      <div className="col-span-2 space-y-1.5 sm:col-span-1">
        <Label htmlFor="displayName">Name</Label>
        <Input id="displayName" name="displayName" defaultValue={profile.displayName ?? ""} placeholder="What should MEDICO call you?" />
      </div>
      <div className="col-span-2 space-y-1.5 sm:col-span-1">
        <Label htmlFor="institution">Medical school</Label>
        <Input id="institution" name="institution" defaultValue={profile.institution ?? ""} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="dailyGoalMinutes">Daily study (min)</Label>
        <Input id="dailyGoalMinutes" name="dailyGoalMinutes" type="number" inputMode="numeric" min={5} max={600} step={5} defaultValue={profile.dailyGoalMinutes} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="aiMonthlyBudgetUsd">AI budget (USD/month)</Label>
        <Input id="aiMonthlyBudgetUsd" name="aiMonthlyBudgetUsd" type="number" inputMode="decimal" min={0} max={1000} step={1} defaultValue={Number(profile.aiMonthlyBudgetUsd)} />
      </div>
      <div className="col-span-2 flex items-center gap-3 border-t border-border pt-4 sm:pt-5">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save profile"}
        </Button>
        <Status state={state} />
      </div>
    </form>
  );
}

type PostingStatus = "completed" | "current" | "upcoming" | null;

/** One posting as a native-style disclosure row: summary when closed, editor when open. */
export function PostingRow({
  posting,
}: {
  posting: {
    postingId: string;
    postingName: string;
    subjectName: string;
    isMajor: boolean;
    status: PostingStatus;
    startDate: string | null;
    endDate: string | null;
  };
}) {
  const [state, action, pending] = useActionState(savePosting, initial);
  const id = posting.postingId;
  return (
    <details className="group border-b border-border last:border-0 [&_summary::-webkit-details-marker]:hidden">
      <summary className="-mx-4 flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 transition-colors active:bg-surface-2 sm:-mx-5 sm:px-5 sm:hover:bg-surface-2/50">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{posting.postingName}</span>
          <span className="block truncate text-xs text-muted">{postingSummary(posting)}</span>
        </span>
        <StatusPill status={posting.status} />
        <ChevronDown className="size-4 shrink-0 text-subtle transition-transform duration-200 group-open:rotate-180" aria-hidden />
      </summary>
      <form
        action={action}
        className="grid grid-cols-2 gap-3 pb-4 pt-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end"
      >
        <input type="hidden" name="postingId" value={id} />
        <div className="col-span-2 space-y-1 lg:col-span-1">
          <Label htmlFor={`status-${id}`} className="text-xs font-medium text-muted">
            Status
          </Label>
          <Select id={`status-${id}`} name="status" defaultValue={posting.status ?? ""}>
            <option value="">Not set</option>
            <option value="completed">Completed</option>
            <option value="current">Current</option>
            <option value="upcoming">Upcoming</option>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor={`start-${id}`} className="text-xs font-medium text-muted">
            Start
          </Label>
          <Input id={`start-${id}`} name="startDate" type="date" defaultValue={posting.startDate ?? ""} className="px-2.5 text-sm" />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`end-${id}`} className="text-xs font-medium text-muted">
            End
          </Label>
          <Input id={`end-${id}`} name="endDate" type="date" defaultValue={posting.endDate ?? ""} className="px-2.5 text-sm" />
        </div>
        <div className="col-span-2 flex items-center gap-3 lg:col-span-1">
          <Button type="submit" disabled={pending} className="flex-1 lg:flex-none">
            {pending ? "Saving…" : "Save"}
          </Button>
          <Status state={state} />
        </div>
      </form>
    </details>
  );
}

const STATUS_LABEL = { completed: "Completed", current: "Current", upcoming: "Upcoming" } as const;
const STATUS_TONE = {
  current: "bg-primary-soft text-primary-soft-fg ring-primary/15",
  completed: "bg-surface-2 text-muted ring-border",
  upcoming: "bg-accent-soft text-accent ring-accent/15",
} as const;

function StatusPill({ status }: { status: PostingStatus }) {
  if (!status) return <span className="shrink-0 text-xs text-subtle">Not set</span>;
  return (
    <span className={cn("inline-flex h-[1.375rem] shrink-0 items-center rounded-md px-2 text-xs font-medium ring-1 ring-inset", STATUS_TONE[status])}>
      {STATUS_LABEL[status]}
    </span>
  );
}

function postingSummary(p: { startDate: string | null; endDate: string | null; status: PostingStatus }): string {
  const fmt = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  if (p.startDate && p.endDate) return `${fmt(p.startDate)} – ${fmt(p.endDate)}`;
  if (p.startDate) return `From ${fmt(p.startDate)}`;
  return p.status ? "No dates set" : "Tap to set status and dates";
}

export function ExamForm({ subjects }: { subjects: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(createExam, initial);
  return (
    <form action={action} className="grid grid-cols-2 gap-3">
      <div className="col-span-2 space-y-1.5">
        <Label htmlFor="exam-title">Exam</Label>
        <Input id="exam-title" name="title" placeholder="e.g. Surgery end-of-posting exam" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="exam-date">Date</Label>
        <Input id="exam-date" name="examDate" type="date" required className="px-2.5 text-sm" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="exam-kind">Type</Label>
        <Select id="exam-kind" name="kind" defaultValue="posting_end" className="pl-2.5 pr-8 text-sm">
          <option value="posting_end">Posting end</option>
          <option value="final_mb">Final MB</option>
          <option value="osce">OSCE / clinical exam</option>
          <option value="mock">Mock</option>
          <option value="other">Other</option>
        </Select>
      </div>
      <div className="col-span-2 space-y-1.5">
        <Label htmlFor="exam-subject">Subject</Label>
        <Select id="exam-subject" name="subjectId" defaultValue="">
          <option value="">Several / all subjects</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
      </div>
      <div className="col-span-2 flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Adding…" : "Add exam"}
        </Button>
        <Status state={state} />
      </div>
    </form>
  );
}
