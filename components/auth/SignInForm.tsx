"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AuthHeading } from "@/components/auth/AuthTabs";
import { CheckboxField, FieldError, FieldLabel, SubmitButton, TextInput } from "@/components/forms/fields";
import { captchaToken, Turnstile, type TurnstileHandle } from "@/components/forms/Turnstile";
import { useFinishSignIn } from "@/hooks/useFinishSignIn";
import { useClearSession } from "@/hooks/useSession";
import { authErrorMessage } from "@/lib/authErrors";

export function SignInForm({ next, expired, siteHost }: { next: string | null; expired: boolean; siteHost: string }) {
  const { signIn } = useAuthActions();
  const clearSession = useClearSession();
  const finish = useFinishSignIn();
  const router = useRouter();
  const turnstile = useRef<TurnstileHandle>(null);
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  // D10: a 24 h session ended. The stale session itself is cleared right before the next sign-in (D63).
  useEffect(() => {
    if (expired) toast.info("Your session expired. Please sign in again.");
  }, [expired]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim().toLowerCase();
    const password = String(form.get("password") ?? "");
    const keepSignedIn = form.get("keepSignedIn") === "on";
    if (!email || !password) return setError("Enter your email and password.");
    setLoading(true);
    setError(undefined);
    const token = await captchaToken(turnstile);
    if (!token) {
      setError("Please complete the security check.");
      setLoading(false);
      return;
    }
    try {
      // D63: start from a clean slate — a previous account's session (or a sign-out still in flight) must never
      // overlap the new one.
      await clearSession();
      const result = await signIn("password", { flow: "signIn", email, password, turnstileToken: token });
      if (!result.signingIn) {
        // Email not verified yet: Convex Auth just sent a fresh code.
        router.push(`/verify-email?email=${encodeURIComponent(email)}${next ? `&next=${encodeURIComponent(next)}` : ""}`);
        return;
      }
      await finish({ keepSignedIn, next });
    } catch (err) {
      setError(authErrorMessage(err));
      turnstile.current?.reset();
      setLoading(false);
    }
  }

  return (
    <form className="mv-in mt-8" onSubmit={onSubmit} noValidate>
      <AuthHeading title="Welcome back" subtitle="Sign in to your dashboard." />
      <div className="mt-7 flex flex-col gap-4">
        <div>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <TextInput id="email" name="email" type="email" autoComplete="username" />
        </div>
        <div>
          <div className="flex items-baseline justify-between">
            <FieldLabel htmlFor="password">Password</FieldLabel>
            <Link href="/forgot-password" className="text-[13px] text-mv-rose hover:underline">
              Forgot?
            </Link>
          </div>
          <TextInput id="password" name="password" type="password" autoComplete="current-password" />
        </div>
      </div>
      <CheckboxField id="keepSignedIn" name="keepSignedIn" className="mt-4 items-center" label="Keep me signed in on this device" />
      <Turnstile ref={turnstile} action="signIn" className="mt-5" />
      <FieldError id="signin-error" message={error} />
      <SubmitButton loading={loading} className="mt-6">
        Sign in
      </SubmitButton>
      <div className="mt-5 rounded-[14px] border border-mv-signal/25 bg-mv-signal/6 px-4 py-4 text-[13px] leading-relaxed text-[#9DD9BE]">
        Check the address bar reads <b>{siteHost}</b> before entering your password. If you&apos;ve turned on 2FA, you&apos;ll be
        asked for your code next.
      </div>
    </form>
  );
}
