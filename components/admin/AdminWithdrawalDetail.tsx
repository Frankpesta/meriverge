"use client";

import { useMutation, useQuery } from "convex/react";
import { format } from "date-fns";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { AmountText, Timeline } from "@/components/data/display";
import { Card, CardTitle, SkeletonBlock } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { toastError } from "@/lib/errors";
import { WithdrawalReview } from "./WithdrawalReview";

const fmt = (ms: number) => format(ms, "d MMM yyyy, HH:mm");

function NoteEditor({ withdrawalId, initial }: { withdrawalId: Id<"withdrawals">; initial: string }) {
  const save = useMutation(api.admin.payments.setWithdrawalNote);
  const [note, setNote] = useState(initial);
  const [busy, setBusy] = useState(false);
  return (
    <Card className="p-5">
      <label htmlFor="wd-note" className="font-display text-base font-semibold">
        Internal note
      </label>
      <p className="mt-0.5 text-xs text-mv-dim">Only admins see this.</p>
      <textarea id="wd-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} className="mt-3 w-full resize-y rounded-xl border border-white/12 bg-mv-ink-2 px-3.5 py-3 text-sm focus:border-mv-crimson focus:outline-none" />
      <Button size="sm" variant="secondary" className="mt-3" loading={busy} disabled={note === initial} onClick={() => { setBusy(true); void save({ withdrawalId, note }).then(() => toast.success("Note saved"), toastError).finally(() => setBusy(false)); }}>
        Save note
      </Button>
    </Card>
  );
}

export function AdminWithdrawalDetail({ withdrawalId }: { withdrawalId: Id<"withdrawals"> }) {
  const data = useQuery(api.admin.payments.getWithdrawal, { withdrawalId });
  if (data === undefined) return <SkeletonBlock className="h-[640px]" />;
  if (data === null) return <Card className="p-8 text-mv-muted">Withdrawal not found.</Card>;
  const w = data.withdrawal;
  return (
    <div className="flex flex-col gap-5">
      <Link href="/admin/payments" className="inline-flex items-center gap-1.5 self-start text-sm text-mv-muted hover:text-mv-text">
        <ArrowLeft className="size-4" aria-hidden="true" /> Deposits &amp; withdrawals
      </Link>
      <div className="flex flex-col items-start gap-5 lg:flex-row">
        <WithdrawalReview withdrawalId={withdrawalId} className="w-full min-w-0 lg:flex-[1_1_420px]" />
        <div className="flex w-full min-w-0 flex-col gap-5 lg:flex-[1_1_360px]">
          <Card className="p-5">
            <CardTitle className="text-base">Timeline</CardTitle>
            <div className="mt-4">
              <Timeline
                formatAt={fmt}
                steps={[
                  { label: "Requested by user", at: w.createdAt, state: "done" },
                  w.status === "pending"
                    ? { label: "Awaiting payout", state: "current" }
                    : w.status === "completed"
                      ? { label: `Sent${w.processedBy ? ` by ${w.processedBy}` : ""}`, at: w.processedAt, state: "done" }
                      : w.status === "rejected"
                        ? { label: `Rejected${w.processedBy ? ` by ${w.processedBy}` : ""}`, at: w.processedAt, state: "failed", note: w.rejectionReason }
                        : { label: "Cancelled by user", at: w.processedAt, state: "failed" },
                ]}
              />
            </div>
          </Card>
          <Card className="p-5 text-sm">
            <CardTitle className="text-base">How the hold was taken</CardTitle>
            <p className="mt-2 text-mv-text-2">
              From earnings <AmountText cents={w.fromEarningsCents} /> · from available <AmountText cents={w.fromAvailableCents} />
            </p>
            <p className="mt-1 text-xs text-mv-dim">Rejections and cancellations return the full amount to available.</p>
          </Card>
          <NoteEditor key={w.adminNote ?? ""} withdrawalId={withdrawalId} initial={w.adminNote ?? ""} />
          <Card className="p-5">
            <CardTitle className="text-base">Ledger entries</CardTitle>
            <ul className="mt-2 divide-y divide-white/5">
              {data.ledger.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span>
                    {e.description}
                    <span className="block text-xs text-mv-dim">{fmt(e.createdAt)}</span>
                  </span>
                  <AmountText cents={e.dPendingWithdrawal} sign />
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
