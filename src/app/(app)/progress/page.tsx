import type { Metadata } from "next";
import { ProgressView } from "@/components/views/module-views";

export const metadata: Metadata = { title: "Progress" };

export default function Page() {
  return <ProgressView />;
}
