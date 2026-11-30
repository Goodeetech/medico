import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ExamResultView } from "@/components/exam/exam-result-view";
import { getCurrentUser } from "@/server/auth";
import { getExamResult } from "@/server/repos/weekly-exam";

export const metadata: Metadata = { title: "Weekly exam result" };

export default function ExamResultPage({ params }: PageProps<"/exam/[id]/result">) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-2xl px-4 pt-20"><div className="h-60 animate-pulse rounded-card bg-surface-3" /></div>}>
      <Result params={params} />
    </Suspense>
  );
}

async function Result({ params }: { params: PageProps<"/exam/[id]/result">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const user = await getCurrentUser();
  const r = await getExamResult(user.id, id);
  if (!r) redirect(`/exam/${id}`);
  return <ExamResultView r={r} />;
}
