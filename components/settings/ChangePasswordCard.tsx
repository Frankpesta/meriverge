"use client";

import { useAction } from "convex/react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Card, CardTitle } from "@/components/dashboard/primitives";
import { FieldError, FieldLabel, TextInput } from "@/components/forms/fields";
import { PasswordMeter } from "@/components/forms/PasswordMeter";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { errorInfo } from "@/lib/errors";
import { passwordProblem } from "@/lib/password";

export function ChangePasswordCard() {
  const change = useAction(api.account.changePassword);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const problem = passwordProblem(next);
    if (!current) return setError("Enter your current password.");
    if (problem) return setError(problem);
    if (next !== confirm) return setError("The new passwords don't match.");
    setBusy(true);
    setError(undefined);
    try {
      await change({ currentPassword: current, newPassword: next });
      setCurrent("");
      setNext("");
      setConfirm("");
      toast.success("Password updated. Your other devices were signed out.");
    } catch (err) {
      setError(errorInfo(err).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-5 sm:p-7">
      <form onSubmit={onSubmit} noValidate>
        <CardTitle>Change password</CardTitle>
        <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-3">
          <div>
            <FieldLabel htmlFor="pw-current">Current</FieldLabel>
            <TextInput id="pw-current" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} className="bg-mv-ink-2" />
          </div>
          <div>
            <FieldLabel htmlFor="pw-new">New</FieldLabel>
            <TextInput id="pw-new" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} className="bg-mv-ink-2" aria-describedby="pw-new-help" />
          </div>
          <div>
            <FieldLabel htmlFor="pw-confirm">Confirm</FieldLabel>
            <TextInput id="pw-confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="bg-mv-ink-2" />
          </div>
        </div>
        {next ? <PasswordMeter password={next} id="pw-new-help" /> : null}
        <FieldError id="pw-error" message={error} />
        <Button type="submit" variant="secondary" className="mt-4" loading={busy}>
          Update password
        </Button>
      </form>
    </Card>
  );
}
