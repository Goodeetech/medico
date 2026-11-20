import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-[70dvh] flex-col items-center justify-center px-6 text-center">
      <p className="text-[4.5rem] font-semibold leading-none tracking-[-0.05em] text-surface-3">404</p>
      <h1 className="mt-4 text-xl font-semibold tracking-[-0.02em]">We couldn&apos;t find that page</h1>
      <p className="mt-2 max-w-sm text-[0.9375rem] leading-relaxed text-muted">
        It may have moved, or the link may be wrong.
      </p>
      <Button asChild variant="secondary" className="mt-7">
        <Link href="/">
          <ArrowLeft aria-hidden />
          Back to Home
        </Link>
      </Button>
    </main>
  );
}
