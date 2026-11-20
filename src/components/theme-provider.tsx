"use client";

import { ThemeProvider as NextThemes, useTheme } from "next-themes";
import { Monitor, Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemes attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      {children}
    </NextThemes>
  );
}

const subscribe = () => () => {};

/** Segmented light / system / dark control. `compact` shows icons only. */
export function ThemeToggle({ className, compact }: { className?: string; compact?: boolean }) {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const options = [
    { value: "light", label: "Light", Icon: Sun },
    { value: "system", label: "System", Icon: Monitor },
    { value: "dark", label: "Dark", Icon: Moon },
  ] as const;

  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      className={cn("inline-flex rounded-[0.7rem] bg-surface-2 p-0.5 ring-1 ring-inset ring-border", className)}
    >
      {options.map(({ value, label, Icon }) => {
        const active = mounted && theme === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={compact ? label : undefined}
            title={compact ? label : undefined}
            onClick={() => setTheme(value)}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-lg text-[0.8125rem] font-medium transition-[background-color,color,box-shadow] duration-150",
              compact ? "h-7 flex-1 px-2" : "h-8 px-3",
              active
                ? "bg-surface text-foreground shadow-sm ring-1 ring-border dark:bg-surface-3"
                : "text-muted hover:text-foreground",
            )}
          >
            <Icon className="size-3.5" aria-hidden />
            {compact ? null : label}
          </button>
        );
      })}
    </div>
  );
}
