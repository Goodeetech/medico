"use client";

import { useActionState, useState } from "react";
import { ArrowRight, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/primitives";
import { sendCode, verifyCode, type SignInState } from "./actions";

export function SignInForm({ next }: { next: string }) {
  const [emailState, emailAction, sending] = useActionState(sendCode, { step: "email" } as SignInState);
  const [codeState, codeAction, verifying] = useActionState(verifyCode, { step: "email" } as SignInState);
  const [restart, setRestart] = useState(0);

  // The code step is shown once a code was sent (and until the user restarts).
  const sentTo = emailState.step === "code" && restart === 0 ? emailState.email : null;

  if (!sentTo) {
    return (
      <form action={emailAction} className="space-y-4" key={`email-${restart}`}>
        <input type="hidden" name="next" value={next} />
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="you@example.com"
            className="h-11"
            required
          />
        </div>
        {emailState.step === "email" && emailState.error ? (
          <p role="alert" className="text-[0.8125rem] font-medium text-danger">
            {emailState.error}
          </p>
        ) : null}
        <Button type="submit" size="lg" className="w-full" disabled={sending}>
          <Mail aria-hidden />
          {sending ? "Sending…" : "Email me a sign-in code"}
        </Button>
      </form>
    );
  }

  const codeError = codeState.step === "code" ? codeState.error : undefined;
  return (
    <form action={codeAction} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="email" value={sentTo} />
      <p className="rounded-xl bg-primary-soft px-4 py-3 text-[0.8125rem] leading-relaxed text-primary-soft-fg ring-1 ring-inset ring-primary/15">
        {emailState.step === "code" ? emailState.notice : null} Sent to <strong>{sentTo}</strong>.
      </p>
      <div className="space-y-1.5">
        <Label htmlFor="code">Sign-in code</Label>
        <Input
          id="code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="123456"
          className="h-12 text-center font-mono text-xl tracking-[0.5em]"
          required
        />
      </div>
      {codeError ? (
        <p role="alert" className="text-[0.8125rem] font-medium text-danger">
          {codeError}
        </p>
      ) : null}
      <Button type="submit" size="lg" className="w-full" disabled={verifying}>
        {verifying ? "Checking…" : "Sign in"}
        <ArrowRight aria-hidden />
      </Button>
      <button
        type="button"
        onClick={() => setRestart((n) => n + 1)}
        className="w-full rounded-lg py-2 text-center text-[0.8125rem] font-medium text-muted transition-colors hover:text-foreground"
      >
        Use a different email
      </button>
    </form>
  );
}
