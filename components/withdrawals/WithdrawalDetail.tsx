"use client";

import { useMutation, useQuery } from "convex/react";
import { format } from "date-fns";
import { CheckCircle2, CircleSlash, XCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { CoinBadge } from "@/components/brand/CoinBadge";
import { AmountText, HashLink, KeyValueList, RefCode, Timeline, type TimelineStep } from "@/components/data/display";
import { Card, CardTitle, EmptyState, SkeletonBlock, StatusPill } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { toastError } from "@/lib/errors";
import { formatUsd } from "@/lib/format";
import { WITHDRAWAL_LABEL, withdrawalTone } from "./status";
import { EmphasisedAddress } from "./WithdrawPage";

const fmt = (ms: number) => format(ms, "d MMM yyyy, HH:mm");

// docs/05 §10.
export function WithdrawalDetail({ withdrawalId }: { withdrawalId: Id<"withdrawals"> }) {
  const w = useQuery(api.withdrawals.get, { withdrawalId });
  const cancel = useMutation(api.withdrawals.cancel);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("new") === "1") {
      toast.success("Withdrawal requested. We'll email you when it's sent.");
      url.searchParams.delete("new");
      window.history.replaceState(null, "", url.toString());
    }
  }, []);

  if (w === undefined) return <SkeletonBlock className="h-[560px]" />;
  if (w === null) {
    return (
      <Card>
        <EmptyState icon={CircleSlash} title="Withdrawal not found" action={<Button asChild variant="secondary"><Link href="/dashboard/withdraw">Back to withdrawals</Link></Button>} />
      </Card>
    );
  }
  const steps: TimelineStep[] = [
    { label: "Requested", at: w.createdAt, state: "done" },
    { label: "Processing", state: w.status === "pending" ? "current" : w.status === "completed" ? "done" : "todo", note: w.status === "pending" ? "Our team sends the funds from the company wallet." : undefined },
    w.status === "completed"
      ? { label: "Sent", at: w.processedAt, state: "done" }
      : w.status === "rejected"
        ? { label: "Rejected · funds returned", at: w.processedAt, state: "failed", note: w.rejectionReason }
        : w.status === "cancelled"
          ? { label: "Cancelled · funds returned", at: w.processedAt, state: "failed" }
          : { label: "Sent", state: "todo" },
  ];

  return (
    <div className="flex max-w-[1000px] flex-col gap-5">
      <Card className="flex flex-col items-center px-6 py-10 text-center">
        {w.status === "pending" ? (
          <span className="size-[76px] animate-spin rounded-full border-[3px] border-mv-gold/20 border-t-mv-gold [animation-duration:1.4s]" aria-hidden="true" />
        ) : w.status === "completed" ? (
          <CheckCircle2 className="size-[76px] text-mv-signal" strokeWidth={1.4} aria-hidden="true" />
        ) : w.status === "rejected" ? (
          <XCircle className="size-[76px] text-mv-danger" strokeWidth={1.4} aria-hidden="true" />
        ) : (
          <CircleSlash className="size-[76px] text-mv-dim" strokeWidth={1.4} aria-hidden="true" />
        )}
        <StatusPill tone={withdrawalTone(w.status)} className="mt-5">
          {WITHDRAWAL_LABEL[w.status]}
        </StatusPill>
        <p className="mt-3 font-display text-[32px] font-semibold tracking-[-0.03em] tabular">{formatUsd(w.amountCents)}</p>
        <p className="mt-1 max-w-md text-sm text-mv-muted">
          {w.status === "pending"
            ? "On hold while our team sends your crypto."
            : w.status === "completed"
              ? `${formatUsd(w.netCents)} in ${w.coin} was sent to your wallet.`
              : w.status === "rejected"
                ? `${w.rejectionReason ?? ""} The full amount was returned to your available balance.`
                : "You cancelled this withdrawal. The amount was returned to your available balance."}
        </p>
      </Card>
      <div className="flex flex-col items-start gap-5 lg:flex-row">
        <Card className="w-full min-w-0 p-5 sm:p-6 lg:flex-[2_1_480px]">
          <CardTitle>Details</CardTitle>
          <KeyValueList
            className="mt-2"
            rows={[
              ["Reference", <RefCode key="r" value={w.ref} />],
              ["Coin & network", <span key="c" className="inline-flex items-center gap-2"><CoinBadge coin={w.coin} size={22} /> {w.coin} · {w.network}</span>],
              ["Destination", <span key="d" className="text-[13px]"><EmphasisedAddress value={w.destinationAddress} /></span>],
              ["Amount", <AmountText key="a" cents={w.amountCents} />],
              ["Fee", <AmountText key="f" cents={w.feeCents} />],
              ["You receive", <AmountText key="n" cents={w.netCents} className="text-mv-signal" />],
              ...(w.payoutTxHash ? ([["Payout hash", <HashLink key="h" value={w.payoutTxHash} networkKey={w.networkKey} />]] as Array<[string, React.ReactNode]>) : []),
              ["Requested", fmt(w.createdAt)],
            ]}
          />
        </Card>
        <div className="flex w-full min-w-0 flex-col gap-5 lg:flex-[1_1_280px]">
          <Card className="p-5 sm:p-6">
            <CardTitle className="text-base">Timeline</CardTitle>
            <div className="mt-4">
              <Timeline steps={steps} formatAt={fmt} />
            </div>
          </Card>
          <Card className="flex flex-col gap-2.5 p-5 sm:p-6">
            {w.status === "pending" ? (
              <Button variant="danger-outline" onClick={() => setConfirm(true)}>
                Cancel withdrawal
              </Button>
            ) : null}
            <Button asChild variant="secondary">
              <Link href={`/dashboard/support/new?category=withdrawals&ref=${w.ref}`}>Contact support</Link>
            </Button>
          </Card>
        </div>
      </div>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={`Cancel withdrawal ${w.ref}?`}
        confirmLabel="Cancel withdrawal"
        tone="danger"
        loading={busy}
        onConfirm={() => {
          setBusy(true);
          void cancel({ withdrawalId })
            .then(() => {
              toast.success("Withdrawal cancelled — funds returned");
              setConfirm(false);
            }, toastError)
            .finally(() => setBusy(false));
        }}
      >
        <p>{formatUsd(w.amountCents)} returns to your available balance right away.</p>
      </ConfirmDialog>
    </div>
  );
}
