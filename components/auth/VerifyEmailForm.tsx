"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AuthHeading } from "@/components/auth/AuthTabs";
import { FieldError, SubmitButton } from "@/components/forms/fields";
import { OtpInput } from "@/components/forms/OtpInput";
import { useFinishSignIn } from "@/hooks/useFinishSignIn";
import { errorInfo } from "@/lib/errors";

const COOLDOWN_S = 60;

export function VerifyEmailForm({ email, next }: { email: string; next: string | null }) {
  const { signIn } = useAuthActions();
  const finish = useFinishSignIn();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(COOLDOWN_S);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function verify(value: string) {
    if (value.length !== 6 || loading) return;
    setLoading(true);
    setError(undefined);
    try {
      const result = await signIn("password", { flow: "email-verification", email, code: value });
      if (!result.signingIn) throw new Error("Invalid code");
      toast.success("Email verified");
      await finish({ keepSignedIn: false, next });
    } catch (err) {
      const info = errorInfo(err);
      setError(info.code ? info.message : "That code is incorrect or has expired.");
      setCode("");
      setLoading(false);
    }
  }

  async function resend() {
    setError(undefined);
    try {
      await signIn("password", { flow: "email-verification", email });
      setCooldown(COOLDOWN_S);
      toast.success("We sent you a new code");
    } catch (err) {
      setError(errorInfo(err).message);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void verify(code);
  }

  if (!email) {
    return (
      <div className="mv-in mt-2">
        <AuthHeading title="Verify your email" subtitle="Start by creating an account or signing in." />
        <Link href="/sign-up" className="mt-6 inline-block text-mv-rose hover:underline">
          Create an account
        </Link>
      </div>
    );
  }

  return (
    <form className="mv-in mt-2" onSubmit={onSubmit} noValidate>
      <AuthHeading title="Check your email" />
      <p className="mt-2 text-mv-muted">
        We sent a 6-digit code to <span className="font-medium text-mv-text">{email}</span>. It expires in 15 minutes.
      </p>
      <div className="mt-8">
        <OtpInput value={code} onChange={setCode} onComplete={verify} disabled={loading} invalid={!!error} autoFocus label="Email verification code" />
        <FieldError id="otp-error" message={error} />
      </div>
      <SubmitButton loading={loading} disabled={code.length !== 6} className="mt-6">
        Verify email
      </SubmitButton>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
        <button
          type="button"
          onClick={resend}
          disabled={cooldown > 0}
          className="text-mv-rose hover:underline disabled:cursor-not-allowed disabled:text-mv-dim disabled:no-underline"
        >
          {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
        </button>
        <Link href="/sign-up" className="text-mv-muted hover:text-mv-text">
          Use a different email
        </Link>
      </div>
    </form>
  );
}
