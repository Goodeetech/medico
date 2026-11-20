import type { Metadata } from "next";
import { ReviewView } from "@/components/views/module-views";

export const metadata: Metadata = { title: "Review" };

export default function Page() {
  return <ReviewView />;
}
