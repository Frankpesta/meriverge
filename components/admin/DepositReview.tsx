"use client";

import { useMutation, useQuery } from "convex/react";
import { format, formatDistanceToNowStrict } from "date-fns";
import { ExternalLink } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { CopyButton, DEPOSIT_LABEL, depositTone } from "@/components/data/display";
import { Card, SkeletonBlock, StatusPill } from "@/components/dashboard/primitives";
import { FieldError, FieldLabel } from "@/components/forms/fields";
import { MoneyInput } from "@/components/forms/MoneyInput";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { errorInfo } from "@/lib/errors";
import { explorerTxUrl } from "@/lib/explorers";
import { formatUsd, maskMiddle } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "./ConfirmDialog";
import { DocumentGrid } from "./DocumentViewer";

// docs/06 §6 deposit review (AdminPayments.dc.html panel). Approve requires confirmation that funds arrived.
export function DepositReview({ depositId, onDone, className }: { depositId: Id<"deposits">; onDone?: () => void; className?: string }) {
  const data = useQuery(api.admin.payments.getDeposit, { depositId });
  const approve = useMutation(api.admin.payments.approveDeposit);
  const reject = useMutation(api.admin.payments.rejectDeposit);
  const [credit, setCredit] = useState<number | null | undefined>(undefined);
  const [confirmed, setConfirmed] = useState(false);
  const [reason, setReason] = useState("");
  const [dialog, setDialog] = useState<"approve" | "reject" | null>(null);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  if (data === undefined) return <SkeletonBlock className={cn("h-[560px]", className)} />;
  if (data === null) return <Card className={cn("p-8 text-mv-muted", className)}>Deposit not found.</Card>;
  const d = data.deposit;
  const creditCents = credit === undefined ? d.claimedCents : credit;
  const diff = creditCents === null ? 0 : creditCents - d.claimedCents;
  const explorer = explorerTxUrl(d.networkKey, d.txHash);
  const pending = d.status === "pending";

  async function run(kind: "approve" | "reject") {
    setBusy(true);
    try {
      if (kind === "approve") {
        const res = await approve({ depositId, creditedCents: creditCents!, confirmed });
        toast.success(`${d.ref} approved — ${formatUsd(creditCents!)} credited${res.referralCents ? ` (+${formatUsd(res.referralCents)} referral reward paid)` : ""}`);
      } else {
        await reject({ depositId, reason });
        toast.success(`${d.ref} rejected — reason emailed to the user`);
      }
      setDialog(null);
      onDone?.();
    } catch (err) {
      toast.error(errorInfo(err).message);
    } finally {
      setBusy(false);
    }
  }

  const facts: Array<[string, React.ReactNode]> = [
    ["Coin & network", `${d.coin} · ${d.network}`],
    ["Amount claimed", formatUsd(d.claimedCents)],
    ["User's tx hash", <span key="h" className="inline-flex items-center gap-1">{maskMiddle(d.txHash, 8)}<CopyButton value={d.txHash} label="Copy transaction hash" className="size-7 rounded-md border-0 bg-transparent" /></span>],
    ["Sent to wallet", maskMiddle(d.walletAddress, 6)],
    ["Submitted", `${format(d.createdAt, "d MMM, HH:mm")} · ${formatDistanceToNowStrict(d.createdAt)} ago`],
    ["Account age", `${data.hints.accountAgeDays} day${data.hints.accountAgeDays === 1 ? "" : "s"} · ${data.hints.priorDeposited} prior deposit${data.hints.priorDeposited === 1 ? "" : "s"}`],
  ];
  if (data.hints.referredBy) facts.push(["Referred by", data.hints.referredBy]);

  return (
    <Card className={cn("border-mv-crimson/30 p-5 sm:p-6", className)} aria-label="Review">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-bold uppercase tracking-[0.14em] text-mv-rose">{pending ? "Confirm deposit" : "Deposit"}</span>
        <span className="font-mono text-xs text-mv-dim">{d.ref}</span>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="font-display text-xl font-semibold">{d.user.name}</p>
        <StatusPill tone={depositTone(d.status)}>{DEPOSIT_LABEL[d.status]}</StatusPill>
      </div>
      <p className="text-[13px] text-mv-muted">
        {d.user.email} · <span className="font-mono">{d.user.publicRef}</span>
        {d.user.status === "suspended" ? <span className="ml-1 text-mv-danger">· suspended</span> : null}
      </p>
      <dl className="mt-4 flex flex-col gap-2.5 rounded-[14px] bg-black/25 p-4 text-[13px]">
        {facts.map(([k, val]) => (
          <div key={k} className="flex justify-between gap-3">
            <dt className="shrink-0 text-mv-muted">{k}</dt>
            <dd className="break-all text-right font-mono">{val}</dd>
          </div>
        ))}
      </dl>
      {explorer ? (
        <a href={explorer} target="_blank" rel="noopener noreferrer" className="mt-3 flex items-center justify-between rounded-xl border border-white/10 px-3.5 py-3 text-[13px] font-semibold hover:bg-white/3">
          <span>Check hash on block explorer</span>
          <ExternalLink className="size-4 text-mv-rose" aria-hidden="true" />
        </a>
      ) : null}
      {d.screenshot ? <DocumentGrid className="mt-3 !grid-cols-1" docs={[{ label: "Payment screenshot", storageId: d.screenshot.storageId, contentType: d.screenshot.contentType }]} /> : null}

      {pending ? (
        <>
          <div className="mt-4">
            <FieldLabel htmlFor={`credit-${d.id}`}>USD to credit</FieldLabel>
            <MoneyInput id={`credit-${d.id}`} valueCents={creditCents} onChangeCents={setCredit} invalid={creditCents === null || creditCents <= 0} />
            {diff !== 0 && creditCents !== null ? (
              <p className="mt-1.5 text-xs text-mv-pill-pending">
                {diff > 0 ? "+" : "−"}
                {formatUsd(Math.abs(diff))} vs the amount claimed. The user is told the credited amount reflects what arrived.
              </p>
            ) : null}
          </div>
          <label className="mt-3.5 flex cursor-pointer items-start gap-2.5 text-[13px] leading-normal text-mv-text-2">
            <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 size-[17px] shrink-0 accent-mv-signal" />
            I confirmed these funds arrived in the company wallet.
          </label>
          <div className="mt-4">
            <label htmlFor={`dreason-${d.id}`} className="text-xs uppercase tracking-[0.12em] text-mv-muted">
              Rejection reason (sent to user)
            </label>
            <textarea
              id={`dreason-${d.id}`}
              rows={2}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setError(undefined);
              }}
              placeholder="e.g. No matching transaction arrived on TRC20."
              className="mt-2 w-full resize-y rounded-xl border border-white/12 bg-mv-ink-2 px-3.5 py-3 text-sm focus:border-mv-crimson focus:outline-none"
            />
            <FieldError id={`dreason-err-${d.id}`} message={error} />
          </div>
          <div className="mt-4 flex gap-2.5">
            <Button variant="danger-outline" className="flex-1" onClick={() => (reason.trim().length < 10 ? setError("Write a reason of at least 10 characters.") : setDialog("reject"))}>
              Reject
            </Button>
            <Button
              variant="success"
              className="flex-[2]"
              onClick={() => {
                if (creditCents === null || creditCents <= 0) return setError("Enter the USD amount to credit.");
                if (!confirmed) return setError("Tick the box to confirm the funds arrived.");
                setError(undefined);
                setDialog("approve");
              }}
            >
              Approve &amp; credit
            </Button>
          </div>
          <p className="mt-3.5 text-xs leading-normal text-mv-dim">Rejections require a reason, which is emailed to the user.</p>
        </>
      ) : (
        <div className="mt-4 rounded-xl bg-white/3 p-3.5 text-[13px] text-mv-text-2">
          {d.status === "deposited" ? <>Credited <b className="font-mono">{formatUsd(d.creditedCents ?? 0)}</b></> : null}
          {d.status === "rejected" ? <>Reason: {d.rejectionReason}</> : null}
          {d.status === "cancelled" ? <>Cancelled by the user.</> : null}
          {d.reviewedBy ? <span className="block text-xs text-mv-dim">by {d.reviewedBy}{d.reviewedAt ? ` · ${format(d.reviewedAt, "d MMM yyyy, HH:mm")}` : ""}</span> : null}
        </div>
      )}

      <ConfirmDialog open={dialog === "approve"} onOpenChange={(o) => !o && setDialog(null)} title={`Approve ${d.ref}?`} confirmLabel="Approve & credit" tone="success" loading={busy} onConfirm={() => void run("approve")}>
        <p>
          <b className="text-mv-text">{formatUsd(creditCents ?? 0)}</b> will be credited to {d.user.name}&apos;s available balance and they&apos;ll be emailed.
          {diff !== 0 ? ` That's ${formatUsd(Math.abs(diff))} ${diff > 0 ? "more" : "less"} than they claimed.` : ""} If this is their first deposit, their referrer is rewarded automatically.
        </p>
      </ConfirmDialog>
      <ConfirmDialog open={dialog === "reject"} onOpenChange={(o) => !o && setDialog(null)} title={`Reject ${d.ref}?`} confirmLabel="Reject deposit" tone="danger" loading={busy} onConfirm={() => void run("reject")}>
        <p>No funds are credited. {d.user.name} is emailed this reason:</p>
        <p className="mt-2 rounded-lg bg-white/4 px-3 py-2 text-mv-text-2">{reason}</p>
      </ConfirmDialog>
    </Card>
  );
}
