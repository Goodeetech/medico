import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** Matches a base (unprefixed) padding utility such as `p-0` or `p-6`. */
const OWN_PADDING = /(^|\s)p-[\w.[\]]+/;

export function Card({ className, ...props }: React.ComponentProps<"div">) {
  // Default padding is responsive (p-4 → sm:p-5). If the caller sets its own `p-*`, skip the default
  // entirely, otherwise the `sm:` default would silently win over e.g. `p-0` on larger screens.
  const padding = className && OWN_PADDING.test(className) ? "" : "p-4 sm:p-5";
  return <div className={cn("rounded-card border border-border bg-surface shadow-sm", padding, className)} {...props} />;
}

/** Header row inside a card: title, optional description, optional trailing action. */
export function CardHeader({
  title,
  description,
  icon,
  action,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start gap-3", className)}>
      {icon ? <IconTile size="sm">{icon}</IconTile> : null}
      <div className="min-w-0 flex-1">
        <h3 className="text-[0.9375rem] font-semibold tracking-[-0.01em]">{title}</h3>
        {description ? <p className="mt-0.5 text-[0.8125rem] leading-relaxed text-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function SectionTitle({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-3 flex items-end justify-between gap-3", className)}>
      <div className="min-w-0">
        <h2 className="text-[0.9375rem] font-semibold tracking-[-0.01em] text-foreground">{title}</h2>
        {description ? <p className="mt-0.5 text-[0.8125rem] text-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

/** Small uppercase label used above headings. */
export function Eyebrow({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      className={cn("text-[0.6875rem] font-semibold uppercase tracking-[0.09em] text-muted", className)}
      {...props}
    />
  );
}

type Tone = "neutral" | "primary" | "accent" | "success" | "warning" | "danger";
const TONES: Record<Tone, string> = {
  neutral: "bg-surface-2 text-muted ring-border",
  primary: "bg-primary-soft text-primary-soft-fg ring-primary/15",
  accent: "bg-accent-soft text-accent ring-accent/15",
  success: "bg-success-soft text-success ring-success/15",
  warning: "bg-warning-soft text-warning ring-warning/20",
  danger: "bg-danger-soft text-danger ring-danger/15",
};

export function Badge({
  tone = "neutral",
  dot,
  className,
  children,
  ...props
}: React.ComponentProps<"span"> & { tone?: Tone; dot?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex h-[1.375rem] shrink-0 items-center gap-1.5 rounded-md px-2 text-xs font-medium ring-1 ring-inset",
        TONES[tone],
        className,
      )}
      {...props}
    >
      {dot ? <span aria-hidden className="size-1.5 rounded-full bg-current" /> : null}
      {children}
    </span>
  );
}

/** Rounded icon container used across cards and lists. */
export function IconTile({
  children,
  tone = "primary",
  size = "md",
  className,
}: {
  children: React.ReactNode;
  tone?: Tone | "solid";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const sizes = {
    sm: "size-8 rounded-lg [&_svg]:size-4",
    md: "size-10 rounded-[0.7rem] [&_svg]:size-5",
    lg: "size-12 rounded-xl [&_svg]:size-6",
  } as const;
  const tones = {
    ...TONES,
    solid: "bg-primary text-primary-foreground ring-transparent",
  } as const;
  return (
    <span
      aria-hidden
      className={cn("flex shrink-0 items-center justify-center ring-1 ring-inset", sizes[size], tones[tone], className)}
    >
      {children}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-card bg-surface-3/70", className)} />;
}

export function Label({ className, ...props }: React.ComponentProps<"label">) {
  return <label className={cn("text-[0.8125rem] font-medium text-foreground-2", className)} {...props} />;
}

const fieldClass = [
  "w-full rounded-control border border-border bg-surface px-3 text-[0.9375rem] text-foreground shadow-xs",
  "placeholder:text-subtle transition-[border-color,box-shadow] duration-150",
  "hover:border-border-strong focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary/15",
  "dark:[color-scheme:dark]",
].join(" ");

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input className={cn(fieldClass, "h-10", className)} {...props} />;
}

export function Select({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <div className="relative">
      <select className={cn(fieldClass, "h-10 cursor-pointer appearance-none pr-9", className)} {...props} />
      <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
    </div>
  );
}

/** Calm, informative empty state: says what will appear here and how to get it. */
export function EmptyState({
  icon,
  title,
  body,
  action,
  className,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center rounded-card border border-border bg-surface px-6 py-10 text-center shadow-xs",
        className,
      )}
    >
      <div className="relative mb-4">
        <div aria-hidden className="absolute inset-0 -m-2 rounded-2xl bg-primary-soft/60 blur-md" />
        <IconTile size="lg" className="relative">
          {icon}
        </IconTile>
      </div>
      <h3 className="text-[0.9375rem] font-semibold">{title}</h3>
      <p className="mt-1.5 max-w-sm text-[0.8125rem] leading-relaxed text-muted">{body}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  eyebrow,
  action,
  className,
}: {
  title: string;
  subtitle?: React.ReactNode;
  eyebrow?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        {eyebrow ? <Eyebrow className="mb-2">{eyebrow}</Eyebrow> : null}
        <h1 className="text-[1.625rem] font-semibold leading-tight tracking-[-0.025em] md:text-[1.875rem]">{title}</h1>
        {subtitle ? <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted sm:text-[0.9375rem]">{subtitle}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}

/** Thin horizontal meter. `value` 0–1. */
export function Meter({ value, className, tone = "primary" }: { value: number; className?: string; tone?: "primary" | "accent" }) {
  return (
    <div className={cn("h-1.5 overflow-hidden rounded-full bg-surface-3", className)}>
      <div
        className={cn("h-full rounded-full transition-[width] duration-700", tone === "primary" ? "bg-primary" : "bg-accent")}
        style={{ width: `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%` }}
      />
    </div>
  );
}
