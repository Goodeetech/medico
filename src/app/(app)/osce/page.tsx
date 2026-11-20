import type { Metadata } from "next";
import { OsceView } from "@/components/views/module-views";

export const metadata: Metadata = { title: "OSCE" };

export default function Page() {
  return <OsceView />;
}
