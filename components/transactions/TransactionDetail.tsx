"use client";

import { useQuery } from "convex/react";
import { format } from "date-fns";
import { CircleSlash } from "lucide-react";
import Link from "next/link";
import { RefCode } from "@/components/data/display";
import { Card, CardTitle, EmptyState, SkeletonBlock, StatusPill } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { formatUsd } from "@/lib/format";
import { cn } from "@/lib/utils";
import { CATEGORY_META, statusTone } from "./rowMeta";

// docs/05 §12: big signed amount, type/status/ref/date/description, balance effect before → after, links,
// "Report a problem". Adjustments show only the user-facing note (the description), never the internal reason.
export function TransactionDetail({ entryId }: { entryId: string }) {
  const d = useQuery(api.transactions.get, { entryId });
  if (d === undefined) return <SkeletonBlock className="h-[520px]" />;
  if (d === null) {
    return (
      <Card>
        <EmptyState icon={CircleSlash} title="Transaction not found" action={<Button asChild variant="secondary"><Link href="/dashboard/transactions">All transactions</Link></Button>} />
      </Card>
    );
  }
  const meta = CATEGORY_META[d.row.category] ?? CATEGORY_META.deposits;
  const buckets: Array<[string, keyof typeof d.after]> = [
    ["Available", "available"],
    ["Earnings", "earnings"],
    ["Invested", "invested"],
    ["Pending withdrawal", "pendingWithdrawal"],
  ];
  return (
    <div className="flex max-w-[900px] flex-col gap-5">
      <Card className="flex flex-col items-center px-6 py-9 text-center">
        <span className="grid size-14 place-items-center rounded-2xl" style={{ background: meta.tint }}>
          <meta.icon className="size-6" style={{ color: meta.color }} aria-hidden="true" />
        </span>
        <p className={cn("mt-4 font-display text-[34px] font-semibold tracking-[-0.03em] tabular", d.row.amountCents > 0 ? "text-mv-signal" : "text-mv-text")}>{formatUsd(d.row.amountCents, { sign: true })}</p>
        <p className="mt-1 font-semibold">{d.row.title}</p>
        <StatusPill tone={statusTone(d.row.status)} className="mt-2">
          {d.row.status}
        </StatusPill>
      </Card>
      <Card className="p-5 sm:p-6">
        <CardTitle>Details</CardTitle>
        <dl className="mt-2 divide-y divide-white/5 text-sm">
          {(
            [
              ["Reference", <RefCode key="r" value={d.row.ref} />],
              ["Date", format(d.row.createdAt, "d MMM yyyy, HH:mm")],
              ["Description", d.description],
            ] as Array<[string, React.ReactNode]>
          ).map(([k, v]) => (
            <div key={k} className="flex flex-wrap justify-between gap-3 py-3">
              <dt className="text-mv-muted">{k}</dt>
              <dd className="text-right">{v}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <Card className="py-2">
        <CardTitle className="px-5 pt-3 sm:px-6">Balance effect</CardTitle>
        <div className="overflow-x-auto">
          <table className="mt-2 w-full min-w-[420px] border-collapse text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-[0.12em] text-mv-dim">
                <th className="px-5 py-2.5 font-medium sm:px-6">Bucket</th>
                <th className="px-2.5 py-2.5 text-right font-medium">Before</th>
                <th className="px-2.5 py-2.5 text-right font-medium">Change</th>
                <th className="px-5 py-2.5 text-right font-medium sm:px-6">After</th>
              </tr>
            </thead>
            <tbody>
              {buckets.map(([label, k]) => {
                const delta = d.after[k] - d.before[k];
                return (
                  <tr key={k} className="border-t border-white/5">
                    <td className="px-5 py-2.5 sm:px-6">{label}</td>
                    <td className="px-2.5 py-2.5 text-right font-mono tabular text-mv-muted">{formatUsd(d.before[k])}</td>
                    <td className={cn("px-2.5 py-2.5 text-right font-mono tabular", delta > 0 ? "text-mv-signal" : delta < 0 ? "text-mv-text" : "text-mv-dim")}>{delta === 0 ? "—" : formatUsd(delta, { sign: true })}</td>
                    <td className="px-5 py-2.5 text-right font-mono tabular sm:px-6">{formatUsd(d.after[k])}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="flex flex-wrap gap-2.5">
        {d.links.depositId ? (
          <Button asChild variant="secondary">
            <Link href={`/dashboard/deposits/${d.links.depositId}`}>View deposit</Link>
          </Button>
        ) : null}
        {d.links.withdrawalId ? (
          <Button asChild variant="secondary">
            <Link href={`/dashboard/withdrawals/${d.links.withdrawalId}`}>View withdrawal</Link>
          </Button>
        ) : null}
        {d.links.investmentId ? (
          <Button asChild variant="secondary">
            <Link href={`/dashboard/investments/${d.links.investmentId}`}>View investment</Link>
          </Button>
        ) : null}
        <Button asChild variant="ghost">
          <Link href={`/dashboard/support/new?ref=${d.row.ref}`}>Report a problem</Link>
        </Button>
      </div>
    </div>
  );
}
