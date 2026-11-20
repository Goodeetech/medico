import type { Metadata } from "next";
import { TutorView } from "@/components/views/module-views";

export const metadata: Metadata = { title: "AI Tutor" };

export default function Page() {
  return <TutorView />;
}
