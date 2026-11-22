import type { Metadata } from "next";
import { Suspense } from "react";
import { Timer, UserRound } from "lucide-react";
import { startCaseAction } from "@/app/(focus)/case/actions";
import { Button } from "@/components/ui/button";
import {
  Badge,
  Card,
  PageHeader,
  SectionTitle,
  Skeleton,
} from "@/components/ui/primitives";
import { PracticeTabs } from "@/components/views/feature-preview";
import { getCurrentUser } from "@/server/auth";
import { listCasesWithBest } from "@/server/repos/clinical";

export const metadata: Metadata = { title: "Clinical" };

const SUBJECT_LABEL: Record<string, string> = {
  medicine: "Medicine",
  surgery: "Surgery",
  "community-medicine": "Community Medicine",
  "obstetrics-gynaecology": "O&G",
  paediatrics: "Paediatrics",
};

export default function ClinicalPage() {
  return (
    <>
      <PageHeader
        eyebrow="Practice"
        title="Clinical"
        subtitle="Clerk fictional patients: history, examination, tests, then your diagnosis and plan. You're marked against a clinical checklist."
      />
      <PracticeTabs active="clinical" />
      <Suspense fallback={<Skeleton className="h-64" />}>
        <Cases />
      </Suspense>
    </>
  );
}

async function Cases() {
  const user = await getCurrentUser();
  const cases = await listCasesWithBest(user.id);
  // Grouped by posting, easiest first within each group.
  const groups = Object.keys(SUBJECT_LABEL)
    .map((subject) => ({
      subject,
      items: cases
        .filter((c) => c.subject === subject)
        .sort((a, b) => a.difficulty - b.difficulty),
    }))
    .filter((g) => g.items.length > 0);
  return (
    <div className="animate-fade-up space-y-7">
      {groups.map((g) => (
        <section key={g.subject}>
          <SectionTitle
            title={SUBJECT_LABEL[g.subject]}
            description={`${g.items.length} ${g.items.length === 1 ? "case" : "cases"}`}
          />
          <div className="space-y-3">
            {g.items.map((c) => (
              <Card key={c.slug} className="p-0">
                <div className="p-4 sm:p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="accent">
                      {SUBJECT_LABEL[c.subject] ?? c.subject}
                    </Badge>
                    <Badge>Difficulty {c.difficulty}/5</Badge>
                    {c.best !== null ? (
                      <Badge tone={c.best >= 0.7 ? "success" : "warning"}>
                        Best {Math.round(c.best * 100)}%
                      </Badge>
                    ) : null}
                  </div>
                  <h2 className="mt-2.5 text-[1.0625rem] font-semibold leading-snug">
                    {c.title}
                  </h2>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                    <UserRound className="size-3.5" aria-hidden />
                    {c.patient} · fictional patient
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    {c.brief}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2.5 border-t border-border bg-surface-2/40 p-3 sm:p-4">
                  <form action={startCaseAction}>
                    <input type="hidden" name="slug" value={c.slug} />
                    <input type="hidden" name="mode" value="learning" />
                    <Button type="submit" className="w-full">
                      Practise
                    </Button>
                  </form>
                  <form action={startCaseAction}>
                    <input type="hidden" name="slug" value={c.slug} />
                    <input type="hidden" name="mode" value="exam" />
                    <Button
                      type="submit"
                      variant="secondary"
                      className="w-full"
                    >
                      <Timer aria-hidden />
                      Exam (15 min)
                    </Button>
                  </form>
                </div>
              </Card>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
