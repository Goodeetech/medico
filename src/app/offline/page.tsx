import type { Metadata } from "next";
import { WifiOff } from "lucide-react";
import { LogoMark } from "@/components/shell/logo";

export const metadata: Metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <div className="relative mb-6">
        <LogoMark className="size-14" />
        <span className="absolute -bottom-1.5 -right-1.5 flex size-7 items-center justify-center rounded-full bg-surface text-muted shadow-md ring-1 ring-border">
          <WifiOff className="size-3.5" aria-hidden />
        </span>
      </div>
      <h1 className="text-xl font-semibold tracking-[-0.02em]">You&apos;re offline</h1>
      <p className="mt-2 max-w-sm text-[0.9375rem] leading-relaxed text-muted">
        MEDICO needs a connection for now. Your progress is saved on the server, so nothing is lost. Reconnect and
        carry on where you stopped.
      </p>
    </main>
  );
}
