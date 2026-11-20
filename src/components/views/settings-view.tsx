import { LogOut, Trash2 } from "lucide-react";
import { ThemeToggle } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/primitives";
import { signOut } from "@/app/(auth)/sign-in/actions";
import { removeExam } from "@/app/(app)/settings/actions";
import { ExamForm, PostingRow, ProfileForm } from "@/app/(app)/settings/forms";

type Profile = { displayName: string | null; institution: string | null; dailyGoalMinutes: number; aiMonthlyBudgetUsd: string };
type Posting = React.ComponentProps<typeof PostingRow>["posting"];
type Exam = { id: string; title: string; examDate: string; subjectName: string | null };

export function SettingsSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="grid gap-3 border-t border-border py-6 first:border-t-0 first:pt-0 sm:gap-4 sm:py-8 xl:grid-cols-[15rem_minmax(0,1fr)] xl:gap-10">
      <div>
        <h2 className="text-[0.9375rem] font-semibold tracking-[-0.01em]">{title}</h2>
        <p className="mt-0.5 text-xs leading-relaxed text-muted sm:mt-1 sm:text-[0.8125rem]">{description}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export function AppearanceSection() {
  return (
    <SettingsSection title="Appearance" description="Light, dark, or follow your device.">
      <Card>
        <ThemeToggle />
      </Card>
    </SettingsSection>
  );
}

export function SettingsView({
  email,
  profile,
  postings,
  exams,
  subjects,
}: {
  email: string | null;
  profile: Profile;
  postings: Posting[];
  exams: Exam[];
  subjects: { id: string; name: string }[];
}) {
  const major = postings.filter((p) => p.isMajor);
  const previous = postings.filter((p) => !p.isMajor);

  return (
    <>
      <SettingsSection title="Profile" description="How MEDICO addresses you and how much time a typical day's plan should fill.">
        <Card>
          <ProfileForm profile={profile} />
          {email ? (
            <p className="mt-5 border-t border-border pt-4 text-xs text-muted">
              Signed in as <span className="font-medium text-foreground-2">{email}</span>
            </p>
          ) : null}
        </Card>
      </SettingsSection>

      <SettingsSection
        title="Postings"
        description="Mark your current posting so the plan leans towards it. Completed postings stay in revision."
      >
        <div className="space-y-4">
          <Card className="p-0">
            <p className="border-b border-border px-4 py-2.5 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-muted sm:px-5">
              Final postings
            </p>
            <div className="px-4 sm:px-5">
              {major.map((p) => (
                <PostingRow key={p.postingId} posting={p} />
              ))}
            </div>
          </Card>
          <Card className="p-0">
            <p className="border-b border-border px-4 py-2.5 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-muted sm:px-5">
              Previous postings
            </p>
            <div className="px-4 sm:px-5">
              {previous.map((p) => (
                <PostingRow key={p.postingId} posting={p} />
              ))}
            </div>
          </Card>
        </div>
      </SettingsSection>

      <SettingsSection title="Exams" description="Revision priority for a subject rises as its exam approaches.">
        <Card className="p-0">
          {exams.length > 0 ? (
            <ul className="divide-y divide-border">
              {exams.map((e) => {
                const d = new Date(`${e.examDate}T00:00:00`);
                return (
                  <li key={e.id} className="flex items-center gap-3.5 px-4 py-3 sm:gap-4 sm:px-5 sm:py-3.5">
                    <div className="flex size-11 shrink-0 flex-col items-center justify-center rounded-[0.7rem] bg-accent-soft text-accent ring-1 ring-inset ring-accent/15">
                      <span className="text-[0.625rem] font-semibold uppercase leading-none tracking-wide">
                        {d.toLocaleDateString("en-GB", { month: "short" })}
                      </span>
                      <span className="mt-0.5 text-base font-semibold leading-none tabular-nums">{d.getDate()}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{e.title}</p>
                      <p className="text-xs text-muted">
                        {d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                        {e.subjectName ? ` · ${e.subjectName}` : ""}
                      </p>
                    </div>
                    <form action={removeExam}>
                      <input type="hidden" name="examId" value={e.id} />
                      <Button type="submit" variant="ghost" size="icon-sm" aria-label={`Remove ${e.title}`}>
                        <Trash2 aria-hidden />
                      </Button>
                    </form>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-4 py-4 text-[0.8125rem] text-muted sm:px-5">No exams yet.</p>
          )}
          <div className="border-t border-border bg-surface-2/40 p-4 sm:p-5">
            <p className="mb-4 text-sm font-semibold">Add an exam</p>
            <ExamForm subjects={subjects} />
          </div>
        </Card>
      </SettingsSection>

      <SettingsSection title="Account" description="Sign out of MEDICO on this device.">
        <form action={signOut}>
          <Button type="submit" variant="secondary">
            <LogOut aria-hidden />
            Sign out
          </Button>
        </form>
      </SettingsSection>
    </>
  );
}
