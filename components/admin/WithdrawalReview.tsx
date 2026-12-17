"use client";

import { useMutation, useQuery } from "convex/react";
import { format, formatDistanceToNowStrict } from "date-fns";
import { TriangleAlert } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { CopyButton, HashLink } from "@/components/data/display";
import { Card, SkeletonBlock, StatusPill } from "@/components/dashboard/primitives";
import { FieldError, FieldLabel, TextInput } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { WITHDRAWAL_LABEL, withdrawalTone } from "@/components/withdrawals/status";
import { EmphasisedAddress } from "@/components/withdrawals/WithdrawPage";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { errorInfo } from "@/lib/errors";
import { isValidTxHash } from "@/lib/explorers";
import { formatUsd } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "./ConfirmDialog";

// docs/06 §6 withdrawal review (AdminPayments.dc.html "Send withdrawal" panel).
export function WithdrawalReview({ withdrawalId, onDone, className }: { withdrawalId: Id<"withdrawals">; onDone?: () => void; className?: string }) {
  const data = useQuery(api.admin.payments.getWithdrawal, { withdrawalId });
  const complete = useMutation(api.admin.payments.completeWithdrawal);
  const reject = useMutation(api.admin.payments.rejectWithdrawal);
  const [hash, setHash] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const [dialog, setDialog] = useState<"complete" | "reject" | null>(null);
  const [busy, setBusy] = useState(false);

  if (data === undefined) return <SkeletonBlock className={cn("h-[560px]", className)} />;
  if (data === null) return <Card className={cn("p-8 text-mv-muted", className)}>Withdrawal not found.</Card>;
  const w = data.withdrawal;
  const h = data.hints;
  const pending = w.status === "pending";

  async function run(kind: "complete" | "reject") {
    setBusy(true);
    try {
      if (kind === "complete") {
        await complete({ withdrawalId, payoutTxHash: hash });
        toast.success(`${w.ref} marked as sent — user emailed with the hash`);
      } else {
        await reject({ withdrawalId, reason });
        toast.success(`${w.ref} rejected — ${formatUsd(w.amountCents)} refunded`);
      }
      setDialog(null);
      onDone?.();
    } catch (err) {
      toast.error(errorInfo(err).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className={cn("border-mv-crimson/30 p-5 sm:p-6", className)} aria-label="Review">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-bold uppercase tracking-[0.14em] text-mv-rose">{pending ? "Send withdrawal" : "Withdrawal"}</span>
        <span className="font-mono text-xs text-mv-dim">{w.ref}</span>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="font-display text-xl font-semibold">{w.user.name}</p>
        <StatusPill tone={withdrawalTone(w.status)}>{WITHDRAWAL_LABEL[w.status]}</StatusPill>
      </div>
      <p className="text-[13px] text-mv-muted">
        {w.user.email} · <span className="font-mono">{w.user.publicRef}</span>
        {w.user.status === "suspended" ? <span className="ml-1 text-mv-danger">· suspended</span> : null}
      </p>

      <div className="mt-4 rounded-[14px] border border-mv-signal/30 bg-mv-signal/6 p-4">
        <p className="text-xs uppercase tracking-[0.12em] text-[#9DD9BE]">Net to send</p>
        <div className="mt-1 flex items-center justify-between gap-3">
          <p className="font-display text-[28px] font-semibold tabular">{formatUsd(w.netCents)}</p>
          <CopyButton value={(w.netCents / 100).toFixed(2)} label="Copy net amount" toastText="Amount copied" />
        </div>
        <p className="text-[13px] text-mv-text-2">
          in {w.coin} on <b>{w.network}</b> · requested {formatUsd(w.amountCents)} − fee {formatUsd(w.feeCents)}
        </p>
      </div>

      <div className="mt-3">
        <p className="text-xs uppercase tracking-[0.12em] text-mv-muted">Send to</p>
        <div className="mt-1.5 flex gap-2">
          <p className="min-w-0 flex-1 rounded-xl border border-white/10 bg-mv-ink-2 px-3.5 py-3 text-[13px]">
            <EmphasisedAddress value={w.destinationAddress} />
          </p>
          <CopyButton value={w.destinationAddress} label="Copy destination address" toastText="Address copied" className="h-auto" />
        </div>
      </div>

      <dl className="mt-3 flex flex-col gap-2 rounded-[14px] bg-black/25 p-4 text-[13px]">
        {[
          ["Requested", `${format(w.createdAt, "d MMM, HH:mm")} · ${formatDistanceToNowStrict(w.createdAt)} ago`],
          ["User's withdrawable", formatUsd(h.withdrawableCents)],
          ["Lifetime deposited", formatUsd(h.lifetimeDepositedCents)],
          ["Account age", `${h.accountAgeDays} day${h.accountAgeDays === 1 ? "" : "s"} · ${h.completedBefore} prior withdrawal${h.completedBefore === 1 ? "" : "s"}`],
        ].map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3">
            <dt className="text-mv-muted">{k}</dt>
            <dd className="text-right font-mono">{v}</dd>
          </div>
        ))}
      </dl>
      {h.firstToThisAddress ? (
        <p className="mt-3 flex gap-2 rounded-xl border border-mv-gold/30 bg-mv-gold/8 px-3.5 py-2.5 text-[13px] text-mv-pill-pending">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          First withdrawal to this address — double-check it with the user if anything looks unusual.
        </p>
      ) : null}

      {pending ? (
        <>
          <p className="mt-4 rounded-xl border border-mv-gold/30 bg-mv-gold/8 px-3.5 py-3 text-xs leading-normal text-mv-pill-pending">
            Send the net amount from the company wallet, then paste the payout hash below.
          </p>
          <div className="mt-3.5">
            <FieldLabel htmlFor={`payout-${w.id}`}>Payout transaction hash</FieldLabel>
            <TextInput id={`payout-${w.id}`} value={hash} onChange={(e) => { setHash(e.target.value.trim()); setError(undefined); }} placeholder="Paste hash after sending" spellCheck={false} autoComplete="off" className="bg-mv-ink-2 py-3 font-mono text-[13px]" invalid={hash !== "" && !isValidTxHash(w.networkKey, hash)} />
          </div>
          <div className="mt-3.5">
            <label htmlFor={`wreason-${w.id}`} className="text-xs uppercase tracking-[0.12em] text-mv-muted">
              Rejection reason (sent to user)
            </label>
            <textarea id={`wreason-${w.id}`} rows={2} value={reason} onChange={(e) => { setReason(e.target.value); setError(undefined); }} className="mt-2 w-full resize-y rounded-xl border border-white/12 bg-mv-ink-2 px-3.5 py-3 text-sm focus:border-mv-crimson focus:outline-none" />
          </div>
          <FieldError id={`werr-${w.id}`} message={error} />
          <div className="mt-4 flex gap-2.5">
            <Button variant="danger-outline" className="flex-1" onClick={() => (reason.trim().length < 10 ? setError("Write a reason of at least 10 characters.") : setDialog("reject"))}>
              Reject &amp; refund
            </Button>
            <Button className="flex-[2]" onClick={() => (!isValidTxHash(w.networkKey, hash) ? setError(`Paste the ${w.network} payout transaction hash first.`) : setDialog("complete"))}>
              Mark as sent
            </Button>
          </div>
          <p className="mt-3.5 text-xs leading-normal text-mv-dim">Rejections require a reason, which is emailed to the user.</p>
        </>
      ) : (
        <div className="mt-4 rounded-xl bg-white/3 p-3.5 text-[13px] text-mv-text-2">
          {w.payoutTxHash ? (
            <span className="flex items-center justify-between gap-2">
              Payout hash <HashLink value={w.payoutTxHash} networkKey={w.networkKey} />
            </span>
          ) : null}
          {w.rejectionReason ? <>Reason: {w.rejectionReason}</> : null}
          {w.status === "cancelled" ? <>Cancelled by the user.</> : null}
          {w.processedBy ? <span className="block text-xs text-mv-dim">by {w.processedBy}{w.processedAt ? ` · ${format(w.processedAt, "d MMM yyyy, HH:mm")}` : ""}</span> : null}
        </div>
      )}

      <ConfirmDialog open={dialog === "complete"} onOpenChange={(o) => !o && setDialog(null)} title={`Mark ${w.ref} as sent?`} confirmLabel="Mark as sent" loading={busy} onConfirm={() => void run("complete")}>
        <p>
          Confirm you sent <b className="text-mv-text">{formatUsd(w.netCents)}</b> in {w.coin} ({w.network}). The held amount leaves the user&apos;s balance and they&apos;re emailed the hash. This can&apos;t be undone.
        </p>
      </ConfirmDialog>
      <ConfirmDialog open={dialog === "reject"} onOpenChange={(o) => !o && setDialog(null)} title={`Reject ${w.ref}?`} confirmLabel="Reject & refund" tone="danger" loading={busy} onConfirm={() => void run("reject")}>
        <p>{formatUsd(w.amountCents)} returns to {w.user.name}&apos;s available balance and they&apos;re emailed this reason:</p>
        <p className="mt-2 rounded-lg bg-white/4 px-3 py-2 text-mv-text-2">{reason}</p>
      </ConfirmDialog>
    </Card>
  );
}
