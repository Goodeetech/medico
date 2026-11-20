import { Suspense } from "react";
import { BottomNav, MobileTopBar, Sidebar } from "./app-nav";

/**
 * The authenticated app frame: sidebar on desktop, top bar + bottom bar on mobile.
 * `pathname` is only passed by the dev preview, which renders screens on other URLs.
 */
export function AppShell({ children, pathname }: { children: React.ReactNode; pathname?: string }) {
  return (
    <div className="flex min-h-dvh">
      <Suspense fallback={<div className="hidden w-[15.5rem] shrink-0 border-r border-border bg-sidebar lg:block" />}>
        <Sidebar pathname={pathname} />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col">
        <Suspense fallback={<div className="h-14 border-b border-border lg:hidden" />}>
          <MobileTopBar pathname={pathname} />
        </Suspense>
        <main className="mx-auto w-full max-w-[72rem] flex-1 px-4 pb-28 pt-5 sm:px-6 sm:pt-7 lg:px-10 lg:pb-16 lg:pt-10">
          {children}
        </main>
      </div>
      <Suspense fallback={null}>
        <BottomNav pathname={pathname} />
      </Suspense>
    </div>
  );
}
