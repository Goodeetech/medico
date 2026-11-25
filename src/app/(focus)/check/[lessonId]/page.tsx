import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CalendarClock, Check } from "lucide-react";
import { DelayedCheck } from "@/components/learning/delayed-check";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/server/auth";
import { getDelayedCheck } from "@/server/repos/lesson-gates";

export const metadata: Metadata = { title: "24-hour check" };

export default function CheckPage({ params }: PageProps<"/check/[lessonId]">) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-2xl px-4 pt-20"><div className="h-40 animate-pulse rounded-card bg-surface-3" /></div>}>
      <Check24 params={params} />
    </Suspense>
  );
}

async function Check24({ params }: { params: PageProps<"/check/[lessonId]">["params"] }) {
  const { lessonId } = await params;
  if (!/^[0-9a-f-]{36}$/.test(lessonId)) notFound();
  const user = await getCurrentUser();
  const check = await getDelayedCheck(user.id, lessonId);
  if (!check) notFound();
  if (check.state.status === "due" && check.questions.length) {
    return <DelayedCheck lessonId={lessonId} title={check.title} backHref={check.backHref} questions={check.questions} />;
  }

  // Not due (or already learned): say so plainly.
  const when = check.state.dueAt ? new Intl.DateTimeFormat("en-GB", { weekday: "long", hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" }).format(check.state.dueAt) : null;
  const learned = check.state.status === "learned";
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <div className={learned ? "flex size-16 items-center justify-center rounded-full bg-success text-white" : "flex size-16 items-center justify-center rounded-full bg-primary-soft text-primary"}>
        {learned ? <Check className="size-8" strokeWidth={3} aria-hidden /> : <CalendarClock className="size-8" aria-hidden />}
      </div>
      <h1 className="mt-5 text-xl font-semibold tracking-[-0.02em]">{learned ? `${check.title}: learned` : check.title}</h1>
      <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted">
        {learned
          ? "You passed the 24-hour check. Your reviews will keep it fresh."
          : when
            ? `Your 24-hour check opens ${when}. Coming back after a gap is what proves it has stuck.`
            : "Finish every part and explain it back first; the 24-hour check is booked after that."}
      </p>
      <Link href={check.backHref} className={buttonVariants({ size: "lg", variant: "secondary", className: "mt-6" })}>
        Back to the lesson
      </Link>
    </div>
  );
}
