"use client";

import { useMutation } from "convex/react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { countryOptions } from "@/lib/countries";
import { errorInfo } from "@/lib/errors";

// docs/06 §3 header actions. Every action is confirmed and audited server-side.
const fld =
  "w-full rounded-[11px] border border-white/12 bg-mv-ink-2 px-3.5 py-3 text-sm text-mv-text placeholder:text-mv-dim focus:border-mv-crimson focus:outline-none";
const lbl = "mb-[7px] block text-[11px] uppercase tracking-[0.12em] text-mv-muted";

export type ActionUser = {
  id: Id<"users">;
  name: string;
  email: string;
  status: "active" | "suspended";
  role: "user" | "admin";
  twoFactorEnabled?: boolean;
  firstName?: string;
  lastName?: string;
  phone?: string;
  country?: string;
};

type Kind = "suspend" | "unsuspend" | "reset2fa" | "promote" | "edit";

export function UserActions({ user, isSelf, compact = false }: { user: ActionUser; isSelf: boolean; compact?: boolean }) {
  const [open, setOpen] = useState<Kind | null>(null);
  if (isSelf) return <p className="text-xs text-mv-dim">This is your account — manage it from Account.</p>;
  const btn = "border-white/12";
  return (
    <div className="flex flex-wrap gap-2">
      {!compact ? (
        <Button variant="secondary" size="sm" className={btn} onClick={() => setOpen("edit")}>
          Edit profile
        </Button>
      ) : null}
      {user.twoFactorEnabled ? (
        <Button variant="secondary" size="sm" className={btn} onClick={() => setOpen("reset2fa")}>
          Reset 2FA
        </Button>
      ) : null}
      {!compact && user.role !== "admin" ? (
        <Button variant="secondary" size="sm" className={btn} onClick={() => setOpen("promote")}>
          Promote to admin
        </Button>
      ) : null}
      {user.status === "suspended" ? (
        <Button variant="secondary" size="sm" className={btn} onClick={() => setOpen("unsuspend")}>
          Unsuspend
        </Button>
      ) : (
        <Button variant="danger-outline" size="sm" onClick={() => setOpen("suspend")}>
          Suspend account
        </Button>
      )}
      {open === "suspend" ? <SuspendDialog user={user} onClose={() => setOpen(null)} /> : null}
      {open === "unsuspend" || open === "reset2fa" ? <SimpleAction kind={open} user={user} onClose={() => setOpen(null)} /> : null}
      {open === "promote" ? <PromoteDialog user={user} onClose={() => setOpen(null)} /> : null}
      {open === "edit" ? <EditProfileDialog user={user} onClose={() => setOpen(null)} /> : null}
    </div>
  );
}

function SimpleAction({ kind, user, onClose }: { kind: "unsuspend" | "reset2fa"; user: ActionUser; onClose: () => void }) {
  const unsuspend = useMutation(api.admin.users.unsuspend);
  const reset = useMutation(api.admin.users.resetTwoFactor);
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    try {
      if (kind === "unsuspend") await unsuspend({ userId: user.id });
      else await reset({ userId: user.id });
      toast.success(kind === "unsuspend" ? `${user.name} is active again` : `2FA reset for ${user.name}`);
      onClose();
    } catch (err) {
      toast.error(errorInfo(err).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <ConfirmDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={kind === "unsuspend" ? `Unsuspend ${user.name}?` : `Reset 2FA for ${user.name}?`}
      confirmLabel={kind === "unsuspend" ? "Unsuspend" : "Reset 2FA"}
      tone={kind === "unsuspend" ? "success" : "danger"}
      loading={busy}
      onConfirm={go}
    >
      {kind === "unsuspend" ? (
        <p>They can sign in and use deposits, investments and withdrawals again. They&apos;ll get an email.</p>
      ) : (
        <p>Two-factor authentication is turned off and their recovery codes stop working. Only do this after verifying their identity. They&apos;ll get a security email.</p>
      )}
    </ConfirmDialog>
  );
}

function SuspendDialog({ user, onClose }: { user: ActionUser; onClose: () => void }) {
  const id = useId();
  const suspend = useMutation(api.admin.users.suspend);
  const [reason, setReason] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  async function go() {
    if (reason.trim().length < 10) return setError("Give a reason of at least 10 characters.");
    setBusy(true);
    try {
      await suspend({ userId: user.id, reason, showReasonToUser: show });
      toast.success(`${user.name} is suspended`);
      onClose();
    } catch (err) {
      setError(errorInfo(err).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="rounded-2xl border-white/10 bg-mv-surface">
        <DialogHeader>
          <DialogTitle className="font-display">Suspend {user.name}?</DialogTitle>
          <DialogDescription>They&apos;ll be signed out of the dashboard and can only reach support. Balances and investments stay as they are; payouts continue.</DialogDescription>
        </DialogHeader>
        <div>
          <label className={lbl} htmlFor={`${id}-r`}>
            Reason (required)
          </label>
          <textarea id={`${id}-r`} rows={3} className={fld} value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={!!error || undefined} aria-describedby={`${id}-e`} />
          {error ? (
            <p id={`${id}-e`} role="alert" className="mt-2 text-[13px] text-mv-danger">
              {error}
            </p>
          ) : null}
        </div>
        <label className="flex items-center gap-2.5 text-sm text-mv-text-3">
          <input type="checkbox" className="size-4 accent-mv-crimson" checked={show} onChange={(e) => setShow(e.target.checked)} />
          Show this reason to the user
        </label>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="danger-outline" loading={busy} onClick={go}>
            Suspend account
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PromoteDialog({ user, onClose }: { user: ActionUser; onClose: () => void }) {
  const id = useId();
  const promote = useMutation(api.admin.users.promoteToAdmin);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const match = typed.trim().toLowerCase() === user.email.toLowerCase();
  async function go() {
    setBusy(true);
    try {
      await promote({ userId: user.id, confirmEmail: typed });
      toast.success(`${user.name} is now an admin`);
      onClose();
    } catch (err) {
      setError(errorInfo(err).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="rounded-2xl border-white/10 bg-mv-surface">
        <DialogHeader>
          <DialogTitle className="font-display">Promote {user.name} to admin?</DialogTitle>
          <DialogDescription>
            Admins can approve deposits, send withdrawals and adjust balances. They must turn on 2FA before using the admin area. Accounts holding funds can&apos;t be promoted.
          </DialogDescription>
        </DialogHeader>
        <div>
          <label className={lbl} htmlFor={`${id}-e`}>
            Type <span className="normal-case tracking-normal text-mv-text">{user.email}</span> to confirm
          </label>
          <input id={`${id}-e`} className={fld} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" aria-describedby={`${id}-err`} />
          {error ? (
            <p id={`${id}-err`} role="alert" className="mt-2 text-[13px] text-mv-danger">
              {error}
            </p>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="danger-outline" disabled={!match} loading={busy} onClick={go}>
            Promote to admin
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EditProfileDialog({ user, onClose }: { user: ActionUser; onClose: () => void }) {
  const id = useId();
  const update = useMutation(api.admin.users.updateProfile);
  const [f, setF] = useState({ firstName: user.firstName ?? "", lastName: user.lastName ?? "", phone: user.phone ?? "", country: user.country ?? "" });
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [countries] = useState(countryOptions);
  async function go() {
    setBusy(true);
    try {
      await update({ userId: user.id, ...f });
      toast.success("Profile updated");
      onClose();
    } catch (err) {
      setError(errorInfo(err).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="rounded-2xl border-white/10 bg-mv-surface">
        <DialogHeader>
          <DialogTitle className="font-display">Edit profile</DialogTitle>
          <DialogDescription>Email can&apos;t be changed here. Changes are audited.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(
            [
              ["firstName", "First name"],
              ["lastName", "Last name"],
              ["phone", "Phone"],
            ] as const
          ).map(([k, l]) => (
            <div key={k}>
              <label className={lbl} htmlFor={`${id}-${k}`}>
                {l}
              </label>
              <input id={`${id}-${k}`} className={fld} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
            </div>
          ))}
          <div>
            <label className={lbl} htmlFor={`${id}-country`}>
              Country
            </label>
            <select id={`${id}-country`} className={fld} value={f.country} onChange={(e) => setF({ ...f, country: e.target.value })}>
              <option value="">—</option>
              {countries.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        {error ? (
          <p role="alert" className="text-[13px] text-mv-danger">
            {error}
          </p>
        ) : null}
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={busy} onClick={go}>
            Save changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
