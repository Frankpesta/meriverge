"use client";

import { useMutation, useQuery } from "convex/react";
import { format } from "date-fns";
import { CheckCircle2, CircleSlash, XCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { CoinBadge } from "@/components/brand/CoinBadge";
import { AmountText, DEPOSIT_LABEL, depositTone, HashLink, KeyValueList, RefCode, Timeline, type TimelineStep } from "@/components/data/display";
import { Card, CardTitle, EmptyState, SkeletonBlock, StatusPill } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useSecureFile } from "@/hooks/useSecureFile";
import { toastError } from "@/lib/errors";
import { formatUsd, maskMiddle } from "@/lib/format";

const fmt = (ms: number) => format(ms, "d MMM yyyy, HH:mm");

function Screenshot({ storageId }: { storageId: string }) {
  const { url, loading, error } = useSecureFile(storageId);
  if (loading) return <SkeletonBlock className="h-20 w-28" />;
  if (error || !url) return <span className="text-mv-dim">{error ?? "Unavailable"}</span>;
  return (
    <a href={url} target="_blank" rel="noopener" className="inline-block overflow-hidden rounded-lg border border-white/10">
      {/* eslint-disable-next-line @next/next/no-img-element -- private blob URL */}
      <img src={url} alt="Payment screenshot" className="h-20 w-28 object-cover" />
    </a>
  );
}

export function DepositDetail({ depositId }: { depositId: Id<"deposits"> }) {
  const data = useQuery(api.deposits.get, { depositId });
  const cancel = useMutation(api.deposits.cancel);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("new") === "1") {
      toast.success("Deposit submitted. We'll email you once it's confirmed.");
      url.searchParams.delete("new");
      window.history.replaceState(null, "", url.toString());
    }
  }, []);

  if (data === undefined) return <SkeletonBlock className="h-[560px]" />;
  if (data === null) {
    return (
      <Card>
        <EmptyState icon={CircleSlash} title="Deposit not found" body="It may belong to another account, or the link is incorrect." action={<Button asChild variant="secondary"><Link href="/dashboard/deposit">Back to deposits</Link></Button>} />
      </Card>
    );
  }
  const d = data.deposit;
  const credited = d.creditedCents;

  const steps: TimelineStep[] = [
    { label: "Submitted", at: d.createdAt, state: "done" },
    {
      label: "Under review",
      state: d.status === "pending" ? "current" : d.status === "cancelled" ? "todo" : "done",
      note: d.status === "pending" ? `Usually reviewed within ${data.reviewHours} hours.` : undefined,
    },
    d.status === "rejected"
      ? { label: "Rejected", at: d.reviewedAt, state: "failed", note: d.rejectionReason }
      : d.status === "cancelled"
        ? { label: "Cancelled by you", state: "failed" }
        : { label: "Deposited", at: d.reviewedAt, state: d.status === "deposited" ? "done" : "todo" },
  ];

  return (
    <div className="flex max-w-[1000px] flex-col gap-5">
      {/* Status hero */}
      <Card className="flex flex-col items-center px-6 py-10 text-center">
        {d.status === "pending" ? (
          <span className="size-[76px] animate-spin rounded-full border-[3px] border-mv-gold/20 border-t-mv-gold [animation-duration:1.4s]" aria-hidden="true" />
        ) : d.status === "deposited" ? (
          <CheckCircle2 className="size-[76px] text-mv-signal" strokeWidth={1.4} aria-hidden="true" />
        ) : d.status === "rejected" ? (
          <XCircle className="size-[76px] text-mv-danger" strokeWidth={1.4} aria-hidden="true" />
        ) : (
          <CircleSlash className="size-[76px] text-mv-dim" strokeWidth={1.4} aria-hidden="true" />
        )}
        <StatusPill tone={depositTone(d.status)} className="mt-5">
          {DEPOSIT_LABEL[d.status]}
        </StatusPill>
        <p className="mt-3 font-display text-[32px] font-semibold tracking-[-0.03em] tabular">{formatUsd(credited ?? d.claimedCents)}</p>
        <p className="mt-1 max-w-md text-sm text-mv-muted">
          {d.status === "pending"
            ? `We're checking that the funds arrived. Usually reviewed within ${data.reviewHours} hours.`
            : d.status === "deposited"
              ? "Credited to your available balance."
              : d.status === "rejected"
                ? d.rejectionReason
                : "You cancelled this deposit."}
        </p>
      </Card>

      <div className="flex flex-col items-start gap-5 lg:flex-row">
        <Card className="w-full min-w-0 p-5 sm:p-6 lg:flex-[2_1_480px]">
          <CardTitle>Details</CardTitle>
          <KeyValueList
            className="mt-2"
            rows={[
              ["Reference", <RefCode key="r" value={d.ref} />],
              [
                "Coin & network",
                <span key="c" className="inline-flex items-center gap-2">
                  <CoinBadge coin={d.coin} size={22} /> {d.coin} · {d.network}
                </span>,
              ],
              ["Sent to", <span key="a" className="font-mono text-[13px]" title={d.walletAddress}>{maskMiddle(d.walletAddress, 8)}</span>],
              ["Amount you entered", <AmountText key="cl" cents={d.claimedCents} />],
              ...(credited !== undefined
                ? ([
                    [
                      "Amount credited",
                      <span key="cr" className="flex flex-col items-end">
                        <AmountText cents={credited} className="text-mv-signal" />
                        {credited !== d.claimedCents ? <span className="mt-0.5 text-xs text-mv-dim">Reflects the value that actually arrived</span> : null}
                      </span>,
                    ],
                  ] as Array<[string, React.ReactNode]>)
                : []),
              ["Transaction hash", <HashLink key="h" value={d.txHash} networkKey={d.networkKey} />],
              ["Submitted", fmt(d.createdAt)],
              ...(d.screenshotId ? ([["Screenshot", <Screenshot key="s" storageId={d.screenshotId} />]] as Array<[string, React.ReactNode]>) : []),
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
            {d.status === "pending" ? (
              <Button variant="danger-outline" onClick={() => setConfirm(true)}>
                Cancel deposit
              </Button>
            ) : null}
            <Button asChild variant="secondary">
              <Link href={`/dashboard/support/new?category=deposits&ref=${d.ref}`}>Contact support</Link>
            </Button>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={`Cancel deposit ${d.ref}?`}
        confirmLabel="Cancel deposit"
        tone="danger"
        loading={busy}
        onConfirm={() => {
          setBusy(true);
          void cancel({ depositId })
            .then(() => {
              toast.success("Deposit cancelled");
              setConfirm(false);
            }, toastError)
            .finally(() => setBusy(false));
        }}
      >
        <p>Only cancel if you haven&apos;t sent the crypto, or sent it to the wrong place. If the funds did arrive, contact support instead.</p>
      </ConfirmDialog>
    </div>
  );
}
