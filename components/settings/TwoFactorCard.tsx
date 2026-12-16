"use client";

import { useAction, useQuery } from "convex/react";
import { Copy, Download, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Card, CardTitle, StatusPill } from "@/components/dashboard/primitives";
import { FieldError } from "@/components/forms/fields";
import { OtpInput } from "@/components/forms/OtpInput";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { errorInfo } from "@/lib/errors";

// docs/05 §18 Security: generate secret → QR + manual key → verify code → 8 recovery codes shown once.
// Disabling requires a current code; admins can't disable (docs/10 §1).
export function TwoFactorCard({ isAdmin = false }: { isAdmin?: boolean }) {
  const status = useQuery(api.twoFactor.status);
  const begin = useAction(api.twoFactorNode.beginSetup);
  const confirm = useAction(api.twoFactorNode.confirmSetup);
  const disable = useAction(api.twoFactorNode.disable);
  const [setup, setSetup] = useState<{ qrDataUrl: string; manualKey: string } | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [disabling, setDisabling] = useState(false);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(undefined);
    try {
      await fn();
    } catch (err) {
      setError(errorInfo(err).message);
      setCode("");
    } finally {
      setBusy(false);
    }
  }

  const download = () => {
    if (!codes) return;
    const text = `Meriverge recovery codes\nGenerated ${new Date().toUTCString()}\n\nEach code works once. Keep them somewhere safe.\n\n${codes.join("\n")}\n`;
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "meriverge-recovery-codes.txt" });
    a.click();
    URL.revokeObjectURL(url);
  };

  if (codes) {
    return (
      <Card className="p-5 sm:p-7">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="size-5 text-mv-signal" aria-hidden="true" />
          <CardTitle>Save your recovery codes</CardTitle>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-mv-muted">
          Two-factor authentication is on. If you lose your phone, each of these codes signs you in once. They won&apos;t be shown
          again.
        </p>
        <ul className="mt-5 grid grid-cols-2 gap-2 rounded-2xl border border-white/8 bg-mv-ink-2 p-4 font-mono text-[15px] tracking-[0.12em] sm:grid-cols-4">
          {codes.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <div className="mt-5 flex flex-wrap gap-2.5">
          <Button variant="secondary" onClick={() => void navigator.clipboard.writeText(codes.join("\n")).then(() => toast.success("Recovery codes copied"))}>
            <Copy aria-hidden="true" /> Copy
          </Button>
          <Button variant="secondary" onClick={download}>
            <Download aria-hidden="true" /> Download .txt
          </Button>
          <Button onClick={() => setCodes(null)}>I&apos;ve saved them</Button>
        </div>
      </Card>
    );
  }

  if (status?.enabled) {
    return (
      <Card className="p-5 sm:p-7">
        <div className="flex flex-wrap items-center gap-2.5">
          <CardTitle>Two-factor authentication</CardTitle>
          <StatusPill tone="success">On</StatusPill>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-mv-muted">
          You&apos;ll be asked for a code from your authenticator app when you sign in and when you withdraw.{" "}
          {status.recoveryCodesRemaining} recovery code{status.recoveryCodesRemaining === 1 ? "" : "s"} left.
        </p>
        {isAdmin ? (
          <p className="mt-3 text-[13px] text-mv-dim">Admin accounts must keep two-factor authentication on.</p>
        ) : disabling ? (
          <div className="mt-5 max-w-sm">
            <p className="mb-3 text-sm text-mv-text-2">Enter a current code to turn 2FA off.</p>
            <OtpInput value={code} onChange={setCode} disabled={busy} invalid={!!error} label="Authenticator code" idPrefix="disable2fa" />
            <FieldError id="disable-error" message={error} />
            <div className="mt-4 flex gap-2.5">
              <Button variant="danger-outline" loading={busy} disabled={code.length !== 6} onClick={() => void run(async () => {
                await disable({ code });
                setDisabling(false);
                setCode("");
                toast.success("Two-factor authentication turned off");
              })}>
                Turn off 2FA
              </Button>
              <Button variant="ghost" onClick={() => setDisabling(false)}>Cancel</Button>
            </div>
          </div>
        ) : (
          <Button variant="danger-outline" className="mt-5" onClick={() => setDisabling(true)}>
            Turn off 2FA
          </Button>
        )}
      </Card>
    );
  }

  return (
    <Card className="flex flex-wrap items-center gap-6 p-5 sm:p-7">
      <div className="min-w-0 flex-[1_1_360px]">
        <div className="flex flex-wrap items-center gap-2.5">
          <CardTitle>Two-factor authentication</CardTitle>
          <StatusPill tone="pending">{isAdmin ? "Required" : "Recommended"}</StatusPill>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-mv-muted">
          Scan the QR code with Google Authenticator, Authy or 1Password, then enter the 6-digit code to switch it on. You&apos;ll
          need a code to sign in and to withdraw.
        </p>
        {setup ? (
          <div className="mt-4 max-w-sm">
            <p className="text-xs uppercase tracking-[0.12em] text-mv-muted">Can&apos;t scan? Enter this key</p>
            <p className="mt-1.5 break-all rounded-xl border border-white/8 bg-mv-ink-2 px-3 py-2.5 font-mono text-sm tracking-[0.12em]">
              {setup.manualKey}
            </p>
            <div className="mt-4">
              <OtpInput value={code} onChange={setCode} disabled={busy} invalid={!!error} label="Authenticator code" idPrefix="enable2fa" autoFocus />
              <FieldError id="enable-error" message={error} />
            </div>
            <Button className="mt-4" loading={busy} disabled={code.length !== 6} onClick={() => void run(async () => {
              const res = await confirm({ code });
              setCodes(res.recoveryCodes);
              setSetup(null);
              setCode("");
            })}>
              Enable 2FA
            </Button>
          </div>
        ) : (
          <>
            <FieldError id="begin-error" message={error} />
            <Button className="mt-4" loading={busy} onClick={() => void run(async () => setSetup(await begin({})))}>
              Set up 2FA
            </Button>
          </>
        )}
      </div>
      {setup ? (
        <div className="shrink-0 rounded-2xl bg-white p-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- server-generated data URL */}
          <img src={setup.qrDataUrl} alt="QR code to add Meriverge to your authenticator app" width={180} height={180} />
        </div>
      ) : null}
    </Card>
  );
}
