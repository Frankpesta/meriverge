"use client";

import { usePaginatedQuery, useQuery } from "convex/react";
import { format } from "date-fns";
import { PieChart } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Card, EmptyState, SkeletonBlock, StatusPill } from "@/components/dashboard/primitives";
import { PAYOUT_LABEL, PER, rateText, SERVICE_META } from "@/components/plans/format";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { formatUsd } from "@/lib/format";
import { cn } from "@/lib/utils";

// docs/05 §5.
export const INV_STATUS = {
  active: { label: "Active", tone: "success" },
  matured: { label: "Matured", tone: "info" },
  reinvested: { label: "Reinvested", tone: "info" },
  cancelled: { label: "Cancelled", tone: "neutral" },
} as const;

export function progress(startAt: number, endAt: number, now: number) {
  return Math.min(100, Math.max(0, ((now - startAt) / (endAt - startAt)) * 100));
}

export function InvestmentsPage() {
  const [tab, setTab] = useState<"active" | "matured" | "all">("active");
  const summary = useQuery(api.investments.summary);
  const { results, status, loadMore } = usePaginatedQuery(api.investments.mine, { status: tab }, { initialNumItems: 25 });
  const [now] = useState(() => Date.now());

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        {[
          ["Total invested", summary ? formatUsd(summary.investedCents) : "—", summary ? `${summary.activeCount} active plan${summary.activeCount === 1 ? "" : "s"}` : ""],
          ["Expected earnings remaining", summary ? formatUsd(summary.remainingEarningsCents) : "—", "Across active plans"],
          ["Next payout", summary?.nextPayout ? formatUsd(summary.nextPayout.cents) : "—", summary?.nextPayout ? `${format(summary.nextPayout.at, "d MMM yyyy")} · ${summary.nextPayout.planName}` : "No upcoming payouts"],
        ].map(([k, v, s]) => (
          <Card key={k} className="p-5">
            <p className="text-[13px] text-mv-muted">{k}</p>
            <p className="mt-2 font-display text-2xl font-semibold tabular">{v}</p>
            <p className="mt-1 truncate text-xs text-mv-dim">{s}</p>
          </Card>
        ))}
      </div>

      <div role="tablist" aria-label="Investment status" className="flex gap-1.5 self-start rounded-[14px] border border-mv-line bg-mv-surface p-[5px]">
        {(["active", "matured", "all"] as const).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn("rounded-[10px] px-4 py-2 text-sm font-semibold capitalize", tab === k ? "bg-mv-crimson text-white" : "text-mv-muted hover:text-mv-text")}>
            {k}
          </button>
        ))}
      </div>

      {status === "LoadingFirstPage" ? (
        <SkeletonBlock className="h-64" />
      ) : results.length === 0 ? (
        <Card>
          <EmptyState icon={PieChart} title={tab === "active" ? "No active investments" : "Nothing here yet"} body="Pick a fixed-rate plan to start earning." action={<Button asChild><Link href="/dashboard/plans">Browse plans</Link></Button>} />
        </Card>
      ) : (
        <>
          {/* Mobile cards */}
          <div className="flex flex-col gap-3 md:hidden">
            {results.map((i) => (
              <Link key={i.id} href={`/dashboard/investments/${i.id}`} className="rounded-[20px] border border-mv-line bg-mv-surface p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{i.terms.name}</p>
                    <p className="text-xs text-mv-dim">
                      {SERVICE_META[i.terms.service].label} · {PAYOUT_LABEL[i.terms.payoutFrequency]} · <span className="font-mono">{i.ref}</span>
                    </p>
                  </div>
                  <StatusPill tone={INV_STATUS[i.status].tone}>{INV_STATUS[i.status].label}</StatusPill>
                </div>
                <div className="mt-3 flex justify-between text-sm">
                  <span className="font-mono tabular">{formatUsd(i.principalCents)}</span>
                  <span className="font-mono tabular text-mv-signal">+{formatUsd(i.paidEarningsCents)}</span>
                </div>
                <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/8" aria-hidden="true">
                  <div className="h-full rounded-full bg-mv-ember" style={{ width: `${progress(i.startAt, i.endAt, now)}%` }} />
                </div>
                <p className="mt-2 text-xs text-mv-dim">
                  {i.status === "active" && i.nextPayoutAt ? `Next payout ${format(i.nextPayoutAt, "d MMM")} · ` : ""}Matures {format(i.endAt, "d MMM yyyy")}
                  {i.autoReinvest && i.status === "active" ? " · Auto-reinvest on" : ""}
                </p>
              </Link>
            ))}
          </div>
          {/* Desktop table */}
          <Card className="hidden overflow-x-auto py-2 md:block">
            <table className="w-full min-w-[900px] border-collapse text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-[0.12em] text-mv-dim">
                  <th className="px-5 py-3 font-medium">Plan</th>
                  <th className="px-2.5 py-3 text-right font-medium">Principal</th>
                  <th className="px-2.5 py-3 font-medium">Rate</th>
                  <th className="px-2.5 py-3 text-right font-medium">Earned / expected</th>
                  <th className="px-2.5 py-3 font-medium">Progress</th>
                  <th className="px-2.5 py-3 font-medium">Next payout</th>
                  <th className="px-2.5 py-3 font-medium">Maturity</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {results.map((i) => (
                  <tr key={i.id} className="border-t border-white/5 hover:bg-white/2">
                    <td className="px-5 py-3.5">
                      <Link href={`/dashboard/investments/${i.id}`} className="font-semibold hover:underline">
                        {i.terms.name}
                      </Link>
                      <span className="block font-mono text-xs text-mv-dim">{i.ref}</span>
                    </td>
                    <td className="px-2.5 py-3.5 text-right font-mono tabular">{formatUsd(i.principalCents)}</td>
                    <td className="px-2.5 py-3.5 text-mv-text-2">
                      {rateText(i.terms.rateBps)} {PER[i.terms.ratePeriod].replace("per ", "/ ")}
                    </td>
                    <td className="px-2.5 py-3.5 text-right font-mono tabular">
                      <span className="text-mv-signal">{formatUsd(i.paidEarningsCents)}</span>
                      <span className="text-mv-dim"> / {formatUsd(i.expectedTotalEarningsCents)}</span>
                    </td>
                    <td className="px-2.5 py-3.5">
                      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-white/8" role="progressbar" aria-valuenow={Math.round(progress(i.startAt, i.endAt, now))} aria-valuemin={0} aria-valuemax={100} aria-label="Time elapsed">
                        <div className="h-full rounded-full bg-mv-ember" style={{ width: `${progress(i.startAt, i.endAt, now)}%` }} />
                      </div>
                      <span className="text-[11px] text-mv-dim">
                        {i.payoutsMade}/{i.payoutsTotal} payouts
                      </span>
                    </td>
                    <td className="px-2.5 py-3.5 text-mv-text-2">{i.status === "active" && i.nextPayoutAt ? `${format(i.nextPayoutAt, "d MMM")} · ${formatUsd(i.nextPayoutCents ?? 0)}` : "—"}</td>
                    <td className="px-2.5 py-3.5 text-mv-text-2">
                      {format(i.endAt, "d MMM yyyy")}
                      {i.autoReinvest && i.status === "active" ? <span className="block text-[11px] text-mv-blue">Auto-reinvest</span> : null}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusPill tone={INV_STATUS[i.status].tone}>{INV_STATUS[i.status].label}</StatusPill>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          {status === "CanLoadMore" ? (
            <Button variant="secondary" className="self-center" onClick={() => loadMore(25)}>
              Load more
            </Button>
          ) : null}
        </>
      )}
    </div>
  );
}
