import type { Metadata } from "next";
import { Suspense } from "react";
import { BrandPanel } from "@/components/shell/brand-panel";
import { Logo } from "@/components/shell/logo";
import { Skeleton } from "@/components/ui/primitives";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <BrandPanel />
      <main className="flex flex-col px-5 py-8 sm:px-10">
        <Logo className="lg:hidden" />
        <div className="mx-auto flex w-full max-w-[22rem] flex-1 flex-col justify-center py-12 animate-fade-up">
          <h1 className="text-[1.625rem] font-semibold tracking-[-0.025em]">Welcome back</h1>
          <p className="mt-1.5 text-[0.9375rem] text-muted">
            Sign in with a one-time code sent to your email. No password needed.
          </p>
          <div className="mt-8">
            <Suspense fallback={<Skeleton className="h-36" />}>
              <FormWithNext searchParams={searchParams} />
            </Suspense>
          </div>
        </div>
        <p className="mx-auto max-w-[22rem] text-center text-xs leading-relaxed text-muted">
          MEDICO is a learning aid. It is not a substitute for supervision, institutional protocols or clinical
          judgement.
        </p>
      </main>
    </div>
  );
}

async function FormWithNext({ searchParams }: { searchParams: PageProps<"/sign-in">["searchParams"] }) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : "/";
  return (
    <>
      {params.error === "link" ? (
        <p role="alert" className="mb-5 rounded-xl bg-warning-soft px-4 py-3 text-[0.8125rem] leading-relaxed text-warning ring-1 ring-inset ring-warning/20">
          That sign-in link couldn&apos;t be used here (it may have opened in a different browser). Request a code
          and type it in instead.
        </p>
      ) : null}
      <SignInForm next={next} />
    </>
  );
}
