"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AuthHeading } from "@/components/auth/AuthTabs";
import { FieldError, FieldLabel, SubmitButton, TextInput } from "@/components/forms/fields";
import { OtpInput } from "@/components/forms/OtpInput";
import { PasswordMeter } from "@/components/forms/PasswordMeter";
import { useFinishSignIn } from "@/hooks/useFinishSignIn";
import { errorInfo } from "@/lib/errors";
import { passwordProblem } from "@/lib/password";

export function ResetPasswordForm({ email }: { email: string }) {
  const { signIn } = useAuthActions();
  const finish = useFinishSignIn();
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (code.length !== 6) return setError("Enter the 6-digit code from your email.");
    const problem = passwordProblem(password);
    if (problem) return setError(problem);
    if (password !== confirm) return setError("The passwords don't match.");
    setLoading(true);
    setError(undefined);
    try {
      await signIn("password", { flow: "reset-verification", email, code, newPassword: password });
      toast.success("Password updated. Other devices have been signed out.");
      await finish({ keepSignedIn: false, next: null });
    } catch (err) {
      const info = errorInfo(err);
      setError(info.code ? info.message : "That code is incorrect or has expired.");
      setLoading(false);
    }
  }

  return (
    <form className="mv-in mt-2" onSubmit={onSubmit} noValidate>
      <AuthHeading title="Choose a new password" />
      <p className="mt-2 text-mv-muted">
        If an account exists for <span className="font-medium text-mv-text">{email || "that email"}</span>, we&apos;ve sent it a 6-digit code.
      </p>
      <div className="mt-7">
        <span className="mb-2 block text-xs uppercase tracking-[0.12em] text-mv-muted">Reset code</span>
        <OtpInput value={code} onChange={setCode} disabled={loading} label="Password reset code" idPrefix="reset" autoFocus />
      </div>
      <div className="mt-5">
        <FieldLabel htmlFor="newPassword">New password</FieldLabel>
        <TextInput id="newPassword" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-describedby="newPassword-help" />
        <PasswordMeter password={password} id="newPassword-help" />
      </div>
      <div className="mt-4">
        <FieldLabel htmlFor="confirmPassword">Confirm new password</FieldLabel>
        <TextInput id="confirmPassword" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      </div>
      <FieldError id="reset-error" message={error} />
      <SubmitButton loading={loading} className="mt-6">
        Update password
      </SubmitButton>
      <p className="mt-5 text-center text-sm text-mv-muted">
        Didn&apos;t get a code?{" "}
        <Link href="/forgot-password" className="text-mv-rose hover:underline">
          Send another
        </Link>
      </p>
    </form>
  );
}
