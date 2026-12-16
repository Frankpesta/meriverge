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
import { DepositReview } from "./DepositReview";

const fmt = (ms: number) => format(ms, "d MMM yyyy, HH:mm");

function NoteEditor({ depositId, initial }: { depositId: Id<"deposits">; initial: string }) {
  const save = useMutation(api.admin.payments.setDepositNote);
  const [note, setNote] = useState(initial);
  const [busy, setBusy] = useState(false);
  return (
    <Card className="p-5">
      <label htmlFor="admin-note" className="font-display text-base font-semibold">
        Internal note
      </label>
      <p className="mt-0.5 text-xs text-mv-dim">Only admins see this.</p>
      <textarea id="admin-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} className="mt-3 w-full resize-y rounded-xl border border-white/12 bg-mv-ink-2 px-3.5 py-3 text-sm focus:border-mv-crimson focus:outline-none" />
      <Button
        size="sm"
        variant="secondary"
        className="mt-3"
        loading={busy}
        disabled={note === initial}
        onClick={() => {
          setBusy(true);
          void save({ depositId, note })
            .then(() => toast.success("Note saved"), toastError)
            .finally(() => setBusy(false));
        }}
      >
        Save note
      </Button>
    </Card>
  );
}

export function AdminDepositDetail({ depositId }: { depositId: Id<"deposits"> }) {
  const data = useQuery(api.admin.payments.getDeposit, { depositId });
  if (data === undefined) return <SkeletonBlock className="h-[640px]" />;
  if (data === null) return <Card className="p-8 text-mv-muted">Deposit not found.</Card>;
  const d = data.deposit;
  return (
    <div className="flex flex-col gap-5">
      <Link href="/admin/payments" className="inline-flex items-center gap-1.5 self-start text-sm text-mv-muted hover:text-mv-text">
        <ArrowLeft className="size-4" aria-hidden="true" /> Deposits &amp; withdrawals
      </Link>
      <div className="flex flex-col items-start gap-5 lg:flex-row">
        <DepositReview depositId={depositId} className="w-full min-w-0 lg:flex-[1_1_420px]" />
        <div className="flex w-full min-w-0 flex-col gap-5 lg:flex-[1_1_360px]">
          <Card className="p-5">
            <CardTitle className="text-base">Timeline</CardTitle>
            <div className="mt-4">
              <Timeline
                formatAt={fmt}
                steps={[
                  { label: "Submitted by user", at: d.createdAt, state: "done" },
                  d.status === "pending"
                    ? { label: "Awaiting review", state: "current" }
                    : d.status === "deposited"
                      ? { label: `Approved${d.reviewedBy ? ` by ${d.reviewedBy}` : ""}`, at: d.reviewedAt, state: "done" }
                      : d.status === "rejected"
                        ? { label: `Rejected${d.reviewedBy ? ` by ${d.reviewedBy}` : ""}`, at: d.reviewedAt, state: "failed", note: d.rejectionReason }
                        : { label: "Cancelled by user", state: "failed" },
                ]}
              />
            </div>
          </Card>
          <Card className="p-5">
            <CardTitle className="text-base">User</CardTitle>
            <p className="mt-2 font-semibold">{d.user.name}</p>
            <p className="text-sm text-mv-muted">{d.user.email}</p>
            <p className="font-mono text-xs text-mv-dim">{d.user.publicRef}</p>
          </Card>
          <NoteEditor key={d.adminNote ?? ""} depositId={depositId} initial={d.adminNote ?? ""} />
          <Card className="p-5">
            <CardTitle className="text-base">Ledger entries</CardTitle>
            {data.ledger.length === 0 ? (
              <p className="mt-2 text-sm text-mv-muted">No balance changes for this deposit.</p>
            ) : (
              <ul className="mt-2 divide-y divide-white/5">
                {data.ledger.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span>
                      {e.description}
                      <span className="block text-xs text-mv-dim">{fmt(e.createdAt)}</span>
                    </span>
                    <AmountText cents={e.dAvailable} sign />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
