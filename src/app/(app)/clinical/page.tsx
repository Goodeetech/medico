import type { Metadata } from "next";
import { ClinicalView } from "@/components/views/module-views";

export const metadata: Metadata = { title: "Clinical" };

export default function Page() {
  return <ClinicalView />;
}
