"use client";

import { usePaginatedQuery, useQuery } from "convex/react";
import { formatDistanceToNowStrict } from "date-fns";
import { ArrowDownToLine, ArrowUpFromLine, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Card, EmptyState, SkeletonBlock } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { formatUsd, maskMiddle } from "@/lib/format";
import { cn } from "@/lib/utils";
import { DepositReview } from "./DepositReview";
import { WithdrawalReview } from "./WithdrawalReview";

// docs/06 §6 + AdminPayments.dc.html.
type Status = "pending" | "deposited" | "rejected" | "cancelled";
const FILTERS: Array<[Status, string]> = [
  ["pending", "Pending"],
  ["deposited", "Approved"],
  ["rejected", "Rejected"],
  ["cancelled", "Cancelled"],
];

function Deposits() {
  const [status, setStatus] = useState<Status>("pending");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Id<"deposits"> | null>(null);
  const { results, status: pageStatus, loadMore } = usePaginatedQuery(api.admin.payments.listDeposits, { status, search: query || undefined }, { initialNumItems: 25 });
  const current = selected && results.some((r) => r.id === selected) ? selected : (results[0]?.id ?? null);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2 text-[13px]" role="group" aria-label="Status">
          {FILTERS.map(([s, label]) => (
            <button
              key={s}
              type="button"
              aria-pressed={status === s}
              onClick={() => {
                setStatus(s);
                setSelected(null);
              }}
              className={cn(
                "min-h-10 rounded-[10px] px-3.5 font-semibold",
                status === s ? (s === "pending" ? "bg-mv-gold/14 text-mv-pill-pending" : "bg-white/8 text-mv-text") : "border border-white/10 text-mv-muted hover:text-mv-text",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <form
          role="search"
          className="flex min-w-0 items-center gap-2 rounded-xl border border-white/8 bg-mv-surface px-3 py-2 focus-within:border-mv-crimson"
          onSubmit={(e) => {
            e.preventDefault();
            setQuery(search.trim());
            setSelected(null);
          }}
        >
          <Search className="size-4 text-mv-dim" aria-hidden="true" />
          <label htmlFor="dep-search" className="sr-only">
            Search by DEP reference or user email
          </label>
          <input id="dep-search" value={search} onChange={(e) => setSearch(e.target.value)} onBlur={() => !search && setQuery("")} placeholder="DEP-000123 or email" className="w-48 min-w-0 bg-transparent text-sm focus:outline-none" />
        </form>
      </div>

      <div className="flex flex-col items-start gap-5 xl:flex-row">
        <Card className="w-full min-w-0 py-2 xl:flex-[2_1_560px]" aria-label="Queue">
          {pageStatus === "LoadingFirstPage" ? (
            <SkeletonBlock className="mx-4 my-3 h-40" />
          ) : results.length === 0 ? (
            <EmptyState icon={ArrowDownToLine} title={query ? "No matches" : status === "pending" ? "No deposits waiting" : "Nothing here yet"} body={query ? "Search by a DEP- reference or a user's exact email." : undefined} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-[0.12em] text-mv-dim">
                    <th className="px-5 py-3.5 font-medium">User</th>
                    <th className="px-2.5 py-3.5 font-medium">Coin</th>
                    <th className="px-2.5 py-3.5 font-medium">User&apos;s tx hash</th>
                    <th className="px-2.5 py-3.5 text-right font-medium">Amount</th>
                    <th className="px-5 py-3.5 text-right font-medium">{status === "pending" ? "Waiting" : "Updated"}</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((r) => {
                    const on = r.id === current;
                    return (
                      <tr key={r.id} className={cn("cursor-pointer border-t border-white/5 transition-colors hover:bg-white/3", on && "bg-mv-crimson/8 shadow-[inset_3px_0_0_#FF4D5E]")} onClick={() => setSelected(r.id)}>
                        <td className="px-5 py-3.5">
                          <Link href={`/admin/deposits/${r.id}`} className="font-semibold hover:underline xl:pointer-events-none xl:hover:no-underline" onClick={(e) => e.stopPropagation()}>
                            {r.user.name}
                          </Link>
                          <span className="mt-0.5 block font-mono text-xs text-mv-dim">{r.ref}</span>
                        </td>
                        <td className="px-2.5 py-3.5 text-mv-text-2">
                          {r.coin} · {r.network}
                        </td>
                        <td className="px-2.5 py-3.5 font-mono text-[13px] text-mv-muted">{maskMiddle(r.txHash, 5)}</td>
                        <td className="px-2.5 py-3.5 text-right font-mono tabular">{formatUsd(r.creditedCents ?? r.claimedCents)}</td>
                        <td className={cn("px-5 py-3.5 text-right text-[13px]", status === "pending" ? "text-mv-pill-pending" : "text-mv-dim")}>
                          {formatDistanceToNowStrict(r.reviewedAt ?? r.createdAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {pageStatus === "CanLoadMore" ? (
            <div className="px-5 py-3">
              <Button variant="ghost" size="sm" onClick={() => loadMore(25)}>
                Load more
              </Button>
            </div>
          ) : null}
        </Card>
        <div className="hidden w-full min-w-0 xl:block xl:flex-[1_1_360px]">
          {current ? <DepositReview key={current} depositId={current} onDone={() => setSelected(null)} /> : null}
        </div>
      </div>
    </div>
  );
}

type WStatus = "pending" | "completed" | "rejected" | "cancelled";
const WFILTERS: Array<[WStatus, string]> = [
  ["pending", "Pending"],
  ["completed", "Completed"],
  ["rejected", "Rejected"],
  ["cancelled", "Cancelled"],
];

function Withdrawals() {
  const [status, setStatus] = useState<WStatus>("pending");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Id<"withdrawals"> | null>(null);
  const { results, status: pageStatus, loadMore } = usePaginatedQuery(api.admin.payments.listWithdrawals, { status, search: query || undefined }, { initialNumItems: 25 });
  const current = selected && results.some((r) => r.id === selected) ? selected : (results[0]?.id ?? null);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2 text-[13px]" role="group" aria-label="Status">
          {WFILTERS.map(([s, label]) => (
            <button
              key={s}
              type="button"
              aria-pressed={status === s}
              onClick={() => {
                setStatus(s);
                setSelected(null);
              }}
              className={cn(
                "min-h-10 rounded-[10px] px-3.5 font-semibold",
                status === s ? (s === "pending" ? "bg-mv-gold/14 text-mv-pill-pending" : "bg-white/8 text-mv-text") : "border border-white/10 text-mv-muted hover:text-mv-text",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <form
          role="search"
          className="flex min-w-0 items-center gap-2 rounded-xl border border-white/8 bg-mv-surface px-3 py-2 focus-within:border-mv-crimson"
          onSubmit={(e) => {
            e.preventDefault();
            setQuery(search.trim());
            setSelected(null);
          }}
        >
          <Search className="size-4 text-mv-dim" aria-hidden="true" />
          <label htmlFor="wd-search" className="sr-only">
            Search by WDR reference or user email
          </label>
          <input id="wd-search" value={search} onChange={(e) => setSearch(e.target.value)} onBlur={() => !search && setQuery("")} placeholder="WDR-000045 or email" className="w-48 min-w-0 bg-transparent text-sm focus:outline-none" />
        </form>
      </div>
      <div className="flex flex-col items-start gap-5 xl:flex-row">
        <Card className="w-full min-w-0 py-2 xl:flex-[2_1_560px]" aria-label="Queue">
          {pageStatus === "LoadingFirstPage" ? (
            <SkeletonBlock className="mx-4 my-3 h-40" />
          ) : results.length === 0 ? (
            <EmptyState icon={ArrowUpFromLine} title={query ? "No matches" : status === "pending" ? "No withdrawals waiting" : "Nothing here yet"} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-[0.12em] text-mv-dim">
                    <th className="px-5 py-3.5 font-medium">User</th>
                    <th className="px-2.5 py-3.5 font-medium">Coin</th>
                    <th className="px-2.5 py-3.5 font-medium">Destination</th>
                    <th className="px-2.5 py-3.5 text-right font-medium">Net to send</th>
                    <th className="px-5 py-3.5 text-right font-medium">{status === "pending" ? "Waiting" : "Updated"}</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((r) => {
                    const on = r.id === current;
                    return (
                      <tr key={r.id} className={cn("cursor-pointer border-t border-white/5 transition-colors hover:bg-white/3", on && "bg-mv-crimson/8 shadow-[inset_3px_0_0_#FF4D5E]")} onClick={() => setSelected(r.id)}>
                        <td className="px-5 py-3.5">
                          <Link href={`/admin/withdrawals/${r.id}`} className="font-semibold hover:underline xl:pointer-events-none xl:hover:no-underline" onClick={(e) => e.stopPropagation()}>
                            {r.user.name}
                          </Link>
                          <span className="mt-0.5 block font-mono text-xs text-mv-dim">{r.ref}</span>
                        </td>
                        <td className="px-2.5 py-3.5 text-mv-text-2">
                          {r.coin} · {r.network}
                        </td>
                        <td className="px-2.5 py-3.5 font-mono text-[13px] text-mv-muted">{maskMiddle(r.destinationAddress, 5)}</td>
                        <td className="px-2.5 py-3.5 text-right font-mono tabular">{formatUsd(r.netCents)}</td>
                        <td className={cn("px-5 py-3.5 text-right text-[13px]", status === "pending" ? "text-mv-pill-pending" : "text-mv-dim")}>
                          {formatDistanceToNowStrict(r.processedAt ?? r.createdAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {pageStatus === "CanLoadMore" ? (
            <div className="px-5 py-3">
              <Button variant="ghost" size="sm" onClick={() => loadMore(25)}>
                Load more
              </Button>
            </div>
          ) : null}
        </Card>
        <div className="hidden w-full min-w-0 xl:block xl:flex-[1_1_360px]">
          {current ? <WithdrawalReview key={current} withdrawalId={current} onDone={() => setSelected(null)} /> : null}
        </div>
      </div>
    </div>
  );
}

export function PaymentsPage() {
  const counts = useQuery(api.admin.payments.counts);
  const [tab, setTab] = useState<"deposits" | "withdrawals">("deposits");
  return (
    <div className="flex flex-col gap-[18px]">
      <div role="tablist" aria-label="Type" className="flex gap-1.5 self-start rounded-[14px] border border-mv-line bg-mv-surface p-[5px]">
        {(
          [
            ["deposits", "Deposits", counts?.deposits],
            ["withdrawals", "Withdrawals", counts?.withdrawals],
          ] as const
        ).map(([k, label, n]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={cn("rounded-[10px] px-[18px] py-2.5 text-sm font-semibold", tab === k ? "bg-mv-crimson text-white" : "text-mv-muted hover:text-mv-text")}
          >
            {label}
            <span className="ml-1.5 rounded-full bg-black/25 px-2 py-0.5 text-xs">{n ?? "–"}</span>
          </button>
        ))}
      </div>
      {counts && tab === "deposits" && counts.deposits > 0 ? (
        <p className="text-[13px] text-mv-muted">
          {counts.deposits} pending · {formatUsd(counts.depositsCents)} claimed in total
        </p>
      ) : null}
      {counts && tab === "withdrawals" && counts.withdrawals > 0 ? (
        <p className="text-[13px] text-mv-muted">
          {counts.withdrawals} pending · {formatUsd(counts.withdrawalsCents)} requested in total
        </p>
      ) : null}
      {tab === "deposits" ? <Deposits /> : <Withdrawals />}
    </div>
  );
}
