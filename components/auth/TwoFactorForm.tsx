"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useAction } from "convex/react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AuthHeading } from "@/components/auth/AuthTabs";
import { FieldError, FieldLabel, SubmitButton, TextInput } from "@/components/forms/fields";
import { OtpInput } from "@/components/forms/OtpInput";
import { api } from "@/convex/_generated/api";
import { errorInfo } from "@/lib/errors";
import { safeNext } from "@/hooks/useFinishSignIn";

export function TwoFactorForm({ next }: { next: string | null }) {
  const verify = useAction(api.twoFactorNode.verifySession);
  const { signOut } = useAuthActions();
  const router = useRouter();
  const [mode, setMode] = useState<"totp" | "recovery">("totp");
  const [code, setCode] = useState("");
  const [recovery, setRecovery] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  async function submit(value: string) {
    if (loading) return;
    setLoading(true);
    setError(undefined);
    try {
      const { recoveryCodesRemaining } = await verify({ code: value, kind: mode });
      if (mode === "recovery") {
        toast.warning(`Recovery code used. ${recoveryCodesRemaining} left — generate new ones in Security settings if you're running low.`);
      }
      window.location.assign(safeNext(next) ?? "/dashboard");
    } catch (err) {
      setError(errorInfo(err).message);
      setCode("");
      setLoading(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void submit(mode === "totp" ? code : recovery);
  }

  return (
    <form className="mv-in mt-2" onSubmit={onSubmit} noValidate>
      <AuthHeading
        title="Two-factor authentication"
        subtitle={mode === "totp" ? "Enter the 6-digit code from your authenticator app." : "Enter one of your saved recovery codes."}
      />
      <div className="mt-8">
        {mode === "totp" ? (
          <OtpInput value={code} onChange={setCode} onComplete={(v) => void submit(v)} disabled={loading} invalid={!!error} autoFocus label="Authenticator code" />
        ) : (
          <>
            <FieldLabel htmlFor="recovery">Recovery code</FieldLabel>
            <TextInput
              id="recovery"
              value={recovery}
              onChange={(e) => setRecovery(e.target.value)}
              placeholder="XXXX-XXXX"
              autoComplete="one-time-code"
              autoCapitalize="characters"
              className="font-mono uppercase tracking-[0.2em]"
              invalid={!!error}
            />
          </>
        )}
        <FieldError id="2fa-error" message={error} />
      </div>
      <SubmitButton loading={loading} disabled={mode === "totp" ? code.length !== 6 : recovery.trim().length < 8} className="mt-6">
        Continue
      </SubmitButton>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
        <button
          type="button"
          className="text-mv-rose hover:underline"
          onClick={() => {
            setMode(mode === "totp" ? "recovery" : "totp");
            setError(undefined);
          }}
        >
          {mode === "totp" ? "Use a recovery code" : "Use my authenticator app"}
        </button>
        <button
          type="button"
          className="text-mv-muted hover:text-mv-text"
          onClick={() => void signOut().then(() => router.replace("/sign-in"))}
        >
          Sign out
        </button>
      </div>
    </form>
  );
}
