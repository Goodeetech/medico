import type { Metadata } from "next";
import { AskScreen } from "@/components/tutor/ask-screen";

export const metadata: Metadata = { title: "Ask the tutor" };

export default function AskPage() {
  return <AskScreen threadId={null} title={null} messages={[]} />;
}
