import Link from "next/link";
import { cn } from "@/lib/utils";
import { Card, Eyebrow, IconTile } from "@/components/ui/primitives";

export type Capability = { icon: React.ReactNode; title: string; body: string };

/**
 * Honest, designed placeholder for a module that isn't switched on yet:
 * explains what will live here, how it works, and what the learner can do now.
 */
export function FeaturePreview({
  icon,
  title,
  body,
  capabilities,
  steps,
  stepsTitle = "How it works",
  action,
  footnote,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  capabilities: Capability[];
  steps?: string[];
  stepsTitle?: string;
  action?: React.ReactNode;
  footnote?: React.ReactNode;
}) {
  return (
    <div className="animate-fade-up space-y-5 sm:space-y-6">
      <Card className="relative overflow-hidden p-0">
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 h-40 bg-[radial-gradient(60%_100%_at_15%_0%,var(--primary-soft),transparent)] opacity-80"
        />
        <div className="relative flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:gap-5 sm:p-8">
          <IconTile size="lg" tone="solid" className="shadow-md sm:size-14 sm:rounded-2xl sm:[&_svg]:size-7">
            {icon}
          </IconTile>
          <div className="min-w-0 flex-1">
            <span className="inline-flex h-6 items-center gap-1.5 rounded-md bg-surface px-2 text-xs font-medium text-muted ring-1 ring-inset ring-border">
              <span aria-hidden className="size-1.5 rounded-full bg-warning" />
              Not available yet
            </span>
            <h2 className="mt-3 text-lg font-semibold leading-snug tracking-[-0.02em] sm:text-xl">{title}</h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted sm:text-[0.9375rem]">{body}</p>
            {action ? <div className="mt-5 flex flex-wrap gap-2.5">{action}</div> : null}
          </div>
        </div>
        <ul className="relative grid border-t border-border sm:grid-cols-2">
          {capabilities.map((c, i) => (
            <li
              key={c.title}
              className={cn(
                "flex gap-3.5 border-border px-5 py-4 sm:p-6",
                i > 0 && "border-t sm:border-t-0",
                i % 2 === 1 && "sm:border-l",
                i >= 2 && "sm:border-t",
              )}
            >
              <IconTile size="sm" tone="neutral">
                {c.icon}
              </IconTile>
              <div className="min-w-0">
                <p className="text-sm font-semibold">{c.title}</p>
                <p className="mt-0.5 text-[0.8125rem] leading-relaxed text-muted">{c.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      {steps ? (
        <section>
          <Eyebrow className="mb-3">{stepsTitle}</Eyebrow>
          <ol className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface shadow-xs sm:grid sm:grid-cols-2 sm:gap-3 sm:divide-y-0 sm:overflow-visible sm:rounded-none sm:border-0 sm:bg-transparent sm:shadow-none lg:grid-cols-4">
            {steps.map((s, i) => (
              <li key={s} className="flex items-baseline gap-3 px-4 py-3.5 sm:block sm:rounded-xl sm:border sm:border-border sm:bg-surface sm:p-4 sm:shadow-xs">
                <span className="text-xs font-semibold tabular-nums text-primary">{String(i + 1).padStart(2, "0")}</span>
                <p className="text-[0.8125rem] leading-relaxed text-foreground-2 sm:mt-1.5">{s}</p>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {footnote ? <p className="flex items-start gap-2 text-xs leading-relaxed text-muted [&_svg]:mt-px [&_svg]:size-3.5 [&_svg]:shrink-0">{footnote}</p> : null}
    </div>
  );
}

/** Two-tab switch between the Clinical simulator and OSCE (OSCE has no slot in the mobile bottom bar). */
export function PracticeTabs({ active }: { active: "clinical" | "osce" }) {
  const tabs = [
    { key: "clinical", href: "/clinical", label: "Case simulator" },
    { key: "osce", href: "/osce", label: "OSCE stations" },
  ] as const;
  return (
    <nav aria-label="Practice" className="mb-5 grid grid-cols-2 rounded-[0.7rem] bg-surface-2 p-0.5 ring-1 ring-inset ring-border sm:mb-6 sm:inline-grid">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={active === t.key ? "page" : undefined}
          className={cn(
            "flex h-9 items-center justify-center rounded-lg px-3.5 text-[0.8125rem] font-medium transition-colors sm:h-8",
            active === t.key
              ? "bg-surface text-foreground shadow-sm ring-1 ring-border dark:bg-surface-3"
              : "text-muted hover:text-foreground",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
