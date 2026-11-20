import { cn } from "@/lib/utils";

/**
 * Circular progress. `value` is 0–1, or null when there is not enough evidence yet
 * (rendered as a dotted ring with an em dash, never as 0%).
 */
export function ProgressRing({
  value,
  size = 76,
  stroke = 7,
  label,
  sublabel,
  tone = "primary",
  className,
}: {
  value: number | null;
  size?: number;
  stroke?: number;
  label: string;
  sublabel?: string;
  tone?: "primary" | "accent";
  className?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = value === null ? 0 : Math.max(0, Math.min(1, value));
  const color = tone === "primary" ? "var(--primary)" : "var(--accent)";

  return (
    <div className={cn("flex items-center gap-4", className)}>
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90" aria-hidden>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--surface-3)"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={value === null ? `0.1 ${c / 28}` : undefined}
          />
          {value !== null ? (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={color}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={c}
              strokeDashoffset={c * (1 - pct)}
              className="transition-[stroke-dashoffset] duration-700"
            />
          ) : null}
        </svg>
        <span
          className={cn(
            "absolute inset-0 flex items-center justify-center text-base font-semibold tabular-nums tracking-tight",
            value === null && "text-subtle",
          )}
        >
          {value === null ? "—" : `${Math.round(pct * 100)}%`}
        </span>
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold">{label}</p>
        {sublabel ? <p className="mt-0.5 text-[0.8125rem] leading-snug text-muted">{sublabel}</p> : null}
      </div>
    </div>
  );
}
