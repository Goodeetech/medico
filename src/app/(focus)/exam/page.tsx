import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ClipboardCheck, Lock, X } from "lucide-react";
import { startWeeklyExamAction } from "./actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/server/auth";
import { getWeeklyExamStatus } from "@/server/repos/weekly-exam";

export const metadata: Metadata = { title: "Weekly exam" };

export default function ExamStartPage() {
  return (
    <Suspense fallback={<div className="h-dvh bg-background" />}>
      <ExamStart />
    </Suspense>
  );
}

async function ExamStart() {
  const user = await getCurrentUser();
  const status = await getWeeklyExamStatus(user.id);
  if (status.state === "in_progress") redirect(`/exam/${status.examId}`);
  if (status.state === "done") redirect(`/exam/${status.examId}/result`);

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="mx-auto flex h-14 w-full max-w-2xl items-center px-4">
        <Link href="/review" aria-label="Back" className="-ml-1.5 flex size-9 items-center justify-center rounded-lg text-muted hover:bg-surface-2">
          <X className="size-5" aria-hidden />
        </Link>
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-6 pb-16 text-center">
        {status.state === "locked" ? (
          <>
            <div className="flex size-16 items-center justify-center rounded-full bg-surface-2 text-muted">
              <Lock className="size-7" aria-hidden />
            </div>
            <h1 className="mt-5 text-xl font-semibold tracking-[-0.02em]">Not unlocked yet</h1>
            <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted">
              The weekly exam mixes questions from everything you&apos;ve studied. It unlocks at {status.needed} studied questions; you have {status.studied}.
            </p>
            <Link href="/learn" className={buttonVariants({ size: "lg", className: "mt-6" })}>
              Go to lessons
            </Link>
          </>
        ) : (
          <>
            <div className="flex size-20 items-center justify-center rounded-full bg-primary-soft text-primary ring-8 ring-primary-soft/40">
              <ClipboardCheck className="size-9" aria-hidden />
            </div>
            <p className="mt-6 text-xs font-semibold uppercase tracking-[0.09em] text-primary">Weekly exam</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-[-0.02em]">Exam conditions</h1>
            <ul className="mt-4 space-y-1.5 text-left text-[0.9375rem] leading-relaxed text-foreground-2">
              <li>• {status.size} questions mixed across everything you&apos;ve studied, more from your weaker topics</li>
              <li>• {status.minutes} minutes: about one minute a question, like Final MB</li>
              <li>• No answers shown until the end; you can change answers until you submit</li>
              <li>• One paper a week. Once you start, the clock runs even if you leave</li>
            </ul>
            <form action={startWeeklyExamAction} className="mt-8 w-full">
              <Button type="submit" size="lg" className="w-full">
                Start the exam
              </Button>
            </form>
          </>
        )}
      </main>
    </div>
  );
}
