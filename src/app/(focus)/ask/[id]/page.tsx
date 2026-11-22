import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AskScreen } from "@/components/tutor/ask-screen";
import { getCurrentUser } from "@/server/auth";
import { getThread, recentMessages } from "@/server/repos/tutor";

export const metadata: Metadata = { title: "Ask the tutor" };

export default function ThreadPage({ params }: PageProps<"/ask/[id]">) {
  return (
    <Suspense fallback={<div className="h-dvh bg-background" />}>
      <Thread params={params} />
    </Suspense>
  );
}

async function Thread({ params }: { params: PageProps<"/ask/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const user = await getCurrentUser();
  const thread = await getThread(user.id, id);
  if (!thread) notFound();
  const messages = await recentMessages(user.id, id, 60);
  return <AskScreen threadId={id} title={thread.title} messages={messages} />;
}
