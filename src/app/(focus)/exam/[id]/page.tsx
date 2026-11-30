import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ExamPlayer } from "@/components/exam/exam-player";
import { getCurrentUser } from "@/server/auth";
import { getExamPaper, submitWeeklyExam } from "@/server/repos/weekly-exam";

export const metadata: Metadata = { title: "Weekly exam" };

export default function ExamPage({ params }: PageProps<"/exam/[id]">) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-2xl px-4 pt-20"><div className="h-48 animate-pulse rounded-card bg-surface-3" /></div>}>
      <Exam params={params} />
    </Suspense>
  );
}

async function Exam({ params }: { params: PageProps<"/exam/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const user = await getCurrentUser();
  const paper = await getExamPaper(user.id, id);
  if (!paper) notFound();
  if (paper.finished) {
    // Time ran out while away (or already submitted): mark it and show the result.
    await submitWeeklyExam(user.id, id);
    redirect(`/exam/${id}/result`);
  }
  return <ExamPlayer examId={id} secondsLeft={paper.secondsLeft} questions={paper.questions} saved={paper.answers} />;
}
