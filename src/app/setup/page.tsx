import type { Metadata } from "next";
import { Database } from "lucide-react";
import { Logo } from "@/components/shell/logo";
import { Card, IconTile } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Setup needed" };

const STEPS = [
  <>
    Copy <Code>.env.example</Code> to <Code>.env.local</Code> and fill in your Supabase values.
  </>,
  <>
    Run <Code>npm run db:migrate</Code> and <Code>npm run db:seed</Code>.
  </>,
  <>Restart the app.</>,
];

/** Shown when Supabase environment variables are missing, instead of a crash. */
export default function SetupPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-5 py-10">
      <Logo className="mb-8" />
      <Card className="p-6 sm:p-8">
        <IconTile size="lg">
          <Database />
        </IconTile>
        <h1 className="mt-5 text-xl font-semibold tracking-[-0.02em]">Connect your database</h1>
        <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted">
          MEDICO needs a Supabase project before you can sign in. The README has the full steps.
        </p>
        <ol className="mt-6 space-y-3 border-t border-border pt-6">
          {STEPS.map((step, i) => (
            <li key={i} className="flex gap-3 text-sm leading-relaxed text-foreground-2">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold tabular-nums text-primary-soft-fg">
                {i + 1}
              </span>
              <span className="pt-0.5">{step}</span>
            </li>
          ))}
        </ol>
      </Card>
    </main>
  );
}

function Code({ children }: { children: React.ReactNode }) {
  return <code className="rounded-md bg-surface-2 px-1.5 py-0.5 font-mono text-[0.8125rem] ring-1 ring-inset ring-border">{children}</code>;
}
