import { useId } from "react";
import { cn } from "@/lib/utils";

/** Brand mark: a rounded tile carrying an "M" drawn as a single ECG trace. */
export function LogoMark({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden>
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#14a39a" />
          <stop offset="1" stopColor="#0b5f63" />
        </linearGradient>
        <linearGradient id={`${id}-hl`} x1="0" y1="0" x2="0" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff" stopOpacity="0.22" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8.5" fill={`url(#${id}-bg)`} />
      <rect width="32" height="32" rx="8.5" fill={`url(#${id}-hl)`} />
      <path
        d="M5.5 17.5h3l2-7 3.5 12 2-8.5 2 8.5 3.5-12 2 7h3"
        fill="none"
        stroke="#fff"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({ className, inverse }: { className?: string; inverse?: boolean }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      <span
        className={cn(
          "text-[0.9375rem] font-bold tracking-[0.16em]",
          inverse ? "text-white" : "text-foreground",
        )}
      >
        MEDICO
      </span>
    </span>
  );
}
