"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Dialog } from "radix-ui";
import { ChevronRight, LayoutGrid, X } from "lucide-react";
import { ThemeToggle } from "@/components/theme-provider";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";
import { MOBILE_ITEMS, MORE_ITEMS, NAV_GROUPS, SETTINGS_ITEM, isActive, type NavItem } from "./nav-config";

/** `pathname` can be overridden (used by the dev preview, which lives on a different URL). */
function usePath(override?: string) {
  const real = usePathname();
  return override ?? real;
}

function SidebarLink({ item, active }: { item: NavItem; active: boolean }) {
  const { href, label, Icon } = item;
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex h-9 items-center gap-3 rounded-lg px-2.5 text-sm transition-colors duration-150",
        active
          ? "bg-surface font-medium text-foreground shadow-sm ring-1 ring-border dark:bg-surface-2"
          : "text-muted hover:bg-surface-2/80 hover:text-foreground",
      )}
    >
      <Icon
        className={cn(
          "size-[1.0625rem] shrink-0 transition-colors",
          active ? "text-primary" : "text-subtle group-hover:text-foreground-2",
        )}
        strokeWidth={active ? 2.2 : 1.9}
        aria-hidden
      />
      {label}
    </Link>
  );
}

export function Sidebar({ pathname: override }: { pathname?: string }) {
  const pathname = usePath(override);
  return (
    <aside className="sticky top-0 hidden h-dvh w-[15.5rem] shrink-0 flex-col border-r border-border bg-sidebar lg:flex">
      <div className="flex h-16 items-center px-5">
        <Link href="/" aria-label="MEDICO home" className="rounded-lg">
          <Logo />
        </Link>
      </div>
      <nav aria-label="Main" className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 pt-3">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="mb-1.5 px-2.5 text-[0.6875rem] font-semibold uppercase tracking-[0.09em] text-subtle">
              {group.label}
            </p>
            <div className="flex flex-col gap-0.5">
              {group.items.map((item) => (
                <SidebarLink key={item.href} item={item} active={isActive(pathname, item.href)} />
              ))}
            </div>
          </div>
        ))}
      </nav>
      <div className="space-y-3 border-t border-border p-3">
        <SidebarLink item={SETTINGS_ITEM} active={isActive(pathname, SETTINGS_ITEM.href)} />
        <ThemeToggle compact className="flex w-full" />
      </div>
    </aside>
  );
}

export function BottomNav({ pathname: override }: { pathname?: string }) {
  const pathname = usePath(override);
  return (
    <nav
      aria-label="Main"
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/90 backdrop-blur-xl backdrop-saturate-150 [transform:translateZ(0)] will-change-transform lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5 px-1">
        {MOBILE_ITEMS.map(({ href, label, Icon }) => {
          const active = isActive(pathname, href) || (href === "/clinical" && isActive(pathname, "/osce"));
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-[3.75rem] flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium tracking-tight transition-colors",
                  active ? "text-primary" : "text-muted",
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-14 items-center justify-center rounded-full transition-colors duration-200",
                    active && "bg-primary-soft",
                  )}
                >
                  <Icon className="size-5" strokeWidth={active ? 2.2 : 1.9} aria-hidden />
                </span>
                {label === "AI Tutor" ? "Tutor" : label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Mobile top bar: logo, plus a "More" sheet for destinations that don't fit the bottom bar. */
export function MobileTopBar({ pathname: override }: { pathname?: string }) {
  const pathname = usePath(override);
  const [open, setOpen] = useState(false);
  const moreActive = MORE_ITEMS.some((i) => isActive(pathname, i.href));

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/80 px-4 backdrop-blur-xl backdrop-saturate-150 lg:hidden">
      <Link href="/" aria-label="MEDICO home" className="rounded-lg">
        <Logo />
      </Link>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger asChild>
          <button
            type="button"
            aria-label="More destinations"
            className={cn(
              "flex size-9 items-center justify-center rounded-lg transition-colors",
              moreActive ? "bg-primary-soft text-primary" : "text-foreground-2 hover:bg-surface-2",
            )}
          >
            <LayoutGrid className="size-[1.125rem]" aria-hidden />
          </button>
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-[#050a12]/45 backdrop-blur-[2px] data-[state=open]:animate-fade-in" />
          <Dialog.Content className="pb-safe fixed inset-x-0 bottom-0 z-50 rounded-t-[1.25rem] border-t border-border bg-surface shadow-lg outline-none data-[state=open]:animate-sheet-up">
            <div aria-hidden className="mx-auto mt-2.5 h-1 w-9 rounded-full bg-surface-3" />
            <div className="flex items-center justify-between px-5 pb-2 pt-3">
              <Dialog.Title className="text-[0.9375rem] font-semibold">More</Dialog.Title>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Close"
                  className="flex size-8 items-center justify-center rounded-lg text-muted hover:bg-surface-2"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </Dialog.Close>
            </div>
            <Dialog.Description className="sr-only">Other sections of MEDICO</Dialog.Description>
            <ul className="px-3">
              {MORE_ITEMS.map(({ href, label, Icon, description }) => {
                const active = isActive(pathname, href);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      onClick={() => setOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3.5 rounded-xl px-2.5 py-3 transition-colors",
                        active ? "bg-primary-soft" : "active:bg-surface-2",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-9 items-center justify-center rounded-[0.65rem] ring-1 ring-inset",
                          active ? "bg-primary text-primary-foreground ring-transparent" : "bg-surface-2 text-foreground-2 ring-border",
                        )}
                      >
                        <Icon className="size-[1.0625rem]" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">{label}</span>
                        {description ? <span className="block truncate text-xs text-muted">{description}</span> : null}
                      </span>
                      <ChevronRight className="size-4 text-subtle" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="mt-2 flex items-center justify-between border-t border-border px-5 py-4">
              <span className="text-sm text-muted">Appearance</span>
              <ThemeToggle compact />
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </header>
  );
}
