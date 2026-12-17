"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useClearSession } from "@/hooks/useSession";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { AuthHeading } from "@/components/auth/AuthTabs";
import { FieldError, FieldLabel, SubmitButton, TextInput } from "@/components/forms/fields";
import { captchaToken, Turnstile, type TurnstileHandle } from "@/components/forms/Turnstile";
import { errorInfo } from "@/lib/errors";

export function ForgotPasswordForm() {
  const { signIn } = useAuthActions();
  const clearSession = useClearSession();
  const router = useRouter();
  const turnstile = useRef<TurnstileHandle>(null);
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError("Enter a valid email address.");
    setLoading(true);
    setError(undefined);
    const token = await captchaToken(turnstile);
    if (!token) {
      setError("Please complete the security check.");
      setLoading(false);
      return;
    }
    try {
      await clearSession(); // D63: never overlap a previous account's session
      await signIn("password", { flow: "reset", email, turnstileToken: token });
    } catch (err) {
      const info = errorInfo(err);
      // Only security-check and rate-limit failures are shown. Anything else (e.g. no such account) continues
      // to the same screen so the form can't be used to find out which emails have accounts.
      if (info.code === "CAPTCHA_FAILED" || info.code === "RATE_LIMITED") {
        setError(info.message);
        turnstile.current?.reset();
        setLoading(false);
        return;
      }
    }
    router.push(`/reset-password?email=${encodeURIComponent(email)}`);
  }

  return (
    <form className="mv-in mt-2" onSubmit={onSubmit} noValidate>
      <AuthHeading title="Forgot your password?" subtitle="Enter your email and we'll send you a reset code." />
      <div className="mt-7">
        <FieldLabel htmlFor="email">Email</FieldLabel>
        <TextInput id="email" name="email" type="email" autoComplete="email" />
      </div>
      <Turnstile ref={turnstile} action="reset" className="mt-5" />
      <FieldError id="forgot-error" message={error} />
      <SubmitButton loading={loading} className="mt-6">
        Send reset code
      </SubmitButton>
      <p className="mt-5 text-center text-sm text-mv-muted">
        Remembered it?{" "}
        <Link href="/sign-in" className="text-mv-rose hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
