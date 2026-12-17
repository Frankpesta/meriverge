"use client";

import { useMutation } from "convex/react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { FieldError } from "@/components/forms/fields";
import { MoneyInput } from "@/components/forms/MoneyInput";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { errorInfo } from "@/lib/errors";
import { formatUsd } from "@/lib/format";
import { cn } from "@/lib/utils";

// docs/06 §3 "Adjust balance" + AdminUsers.dc.html form. Reason is internal (≥ 10 chars); the note is what the user sees.
const fld =
  "w-full rounded-[11px] border border-white/12 bg-mv-ink-2 px-3.5 py-3 text-sm text-mv-text placeholder:text-mv-dim focus:border-mv-crimson focus:outline-none";
const lbl = "mb-[7px] block text-[11px] uppercase tracking-[0.12em] text-mv-muted";

export function AdjustBalanceForm({
  user,
  onDone,
  className,
}: {
  user: { id: Id<"users">; name: string; availableCents: number; earningsCents: number };
  onDone?: () => void;
  className?: string;
}) {
  const id = useId();
  const adjust = useMutation(api.admin.users.adjustBalance);
  const [bucket, setBucket] = useState<"available" | "earnings">("available");
  const [direction, setDirection] = useState<"credit" | "debit">("credit");
  const [amount, setAmount] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [notifyUser, setNotify] = useState(true);
  const [errors, setErrors] = useState<{ amount?: string; reason?: string }>({});
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  const current = bucket === "available" ? user.availableCents : user.earningsCents;
  const delta = (amount ?? 0) * (direction === "credit" ? 1 : -1);
  const after = current + delta;
  const label = direction === "credit" ? "Credit" : "Debit";

  function check() {
    const e: typeof errors = {};
    if (!amount || amount <= 0) e.amount = "Enter an amount greater than $0.00.";
    else if (after < 0) e.amount = `This would take ${bucket} below $0.00 (current ${formatUsd(current)}).`;
    if (reason.trim().length < 10) e.reason = "Give a reason of at least 10 characters.";
    setErrors(e);
    if (Object.keys(e).length === 0) setConfirm(true);
  }

  async function submit() {
    if (!amount) return;
    setBusy(true);
    try {
      const res = await adjust({ userId: user.id, bucket, direction, amountCents: amount, reason, notifyUser, userFacingNote: note.trim() || undefined });
      toast.success(`${res.ref}: ${bucket} is now ${formatUsd(res.afterCents)}`);
      setAmount(null);
      setReason("");
      setNote("");
      setConfirm(false);
      onDone?.();
    } catch (err) {
      toast.error(errorInfo(err).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className={cn("flex flex-col gap-3 rounded-2xl border border-mv-crimson/30 bg-mv-crimson/4 p-[18px]", className)}
      onSubmit={(e) => {
        e.preventDefault();
        check();
      }}
      noValidate
    >
      <p className="font-display font-semibold">Adjust balance</p>
      <div className="grid grid-cols-2 gap-2.5">
        <div className="min-w-0">
          <label className={lbl} htmlFor={`${id}-bucket`}>
            Balance
          </label>
          <select id={`${id}-bucket`} className={fld} value={bucket} onChange={(e) => setBucket(e.target.value as typeof bucket)}>
            <option value="available">Available</option>
            <option value="earnings">Earnings</option>
          </select>
        </div>
        <div className="min-w-0">
          <span className={lbl} id={`${id}-dir`}>
            Direction
          </span>
          <div role="group" aria-labelledby={`${id}-dir`} className="flex gap-1 rounded-[11px] border border-white/12 bg-mv-ink-2 p-[3px]">
            {(["credit", "debit"] as const).map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={direction === d}
                onClick={() => setDirection(d)}
                className={cn(
                  "flex-1 rounded-lg p-2 text-[13px] font-semibold capitalize",
                  direction === d ? (d === "credit" ? "bg-mv-signal text-mv-ink" : "bg-mv-ember text-mv-ink") : "text-mv-muted hover:text-mv-text",
                )}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div>
        <label className={lbl} htmlFor={`${id}-amount`}>
          Amount (USD)
        </label>
        <MoneyInput id={`${id}-amount`} valueCents={amount} onChangeCents={setAmount} invalid={!!errors.amount} aria-describedby={`${id}-amount-err ${id}-after`} placeholder="0.00" />
        <p id={`${id}-after`} className="mt-1.5 text-xs text-mv-muted">
          {bucket === "available" ? "Available" : "Earnings"}: <span className="font-mono tabular">{formatUsd(current)}</span> →{" "}
          <span className={cn("font-mono tabular", after < 0 ? "text-mv-danger" : "text-mv-text")}>{formatUsd(after)}</span>
        </p>
        <FieldError id={`${id}-amount-err`} message={errors.amount} />
      </div>
      <div>
        <label className={lbl} htmlFor={`${id}-reason`}>
          Reason (required, internal)
        </label>
        <textarea
          id={`${id}-reason`}
          rows={3}
          className={cn(fld, "resize-y")}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          aria-invalid={!!errors.reason || undefined}
          aria-describedby={`${id}-reason-err`}
          placeholder="e.g. Correction for deposit DEP-000123 credited twice"
        />
        <FieldError id={`${id}-reason-err`} message={errors.reason} />
      </div>
      <div>
        <label className={lbl} htmlFor={`${id}-note`}>
          Note to user (optional)
        </label>
        <input id={`${id}-note`} className={fld} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="Shown in their transaction list" />
      </div>
      <label className="flex items-center gap-2.5 text-sm text-mv-text-3">
        <input type="checkbox" className="size-4 accent-mv-crimson" checked={notifyUser} onChange={(e) => setNotify(e.target.checked)} />
        Notify user (in-app + email)
      </label>
      <Button type="submit" className="h-auto py-3">
        {label} balance
      </Button>
      <p className="text-xs leading-relaxed text-mv-dim">Recorded to the backend audit trail with your admin ID, the reason and before/after balances.</p>

      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title={`${label} ${formatUsd(amount ?? 0)}?`} confirmLabel={`${label} balance`} tone={direction === "credit" ? "success" : "danger"} loading={busy} onConfirm={submit}>
        <p>
          {user.name}&apos;s {bucket} balance goes from <b className="font-mono">{formatUsd(current)}</b> to <b className="font-mono">{formatUsd(after)}</b>.
        </p>
        <p className="mt-2">Reason: {reason.trim()}</p>
        <p className="mt-2">{notifyUser ? `They'll be notified${note.trim() ? ` with the note “${note.trim()}”` : ""}. The reason is never shown to them.` : "They won't be notified."}</p>
      </ConfirmDialog>
    </form>
  );
}
