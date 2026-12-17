"use client";

import { useQuery } from "convex/react";
import { format } from "date-fns";
import { ArrowDownToLine, ArrowUpFromLine, Clock3, Receipt, Search, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Card, EmptyState, SkeletonBlock, StatusPill } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { useMinuteNow } from "@/hooks/useMinuteNow";
import { formatUsd } from "@/lib/format";
import { cn } from "@/lib/utils";
import { amountClass, CATEGORY_META, statusTone } from "./rowMeta";

// docs/05 §11 + Transactions.dc.html. No export (out of scope for v1).
type Category = "all" | "deposits" | "withdrawals" | "investments" | "earnings" | "referrals" | "adjustments";
type Period = "30d" | "90d" | "year" | "all";
const TABS: Array<[Category, string]> = [
  ["all", "All"],
  ["deposits", "Deposits"],
  ["withdrawals", "Withdrawals"],
  ["investments", "Investments"],
  ["earnings", "Earnings"],
  ["referrals", "Referrals"],
  ["adjustments", "Adjustments"],
];

export function TransactionsPage() {
  const params = useSearchParams();
  const router = useRouter();
  const now = useMinuteNow();
  const [category, setCategory] = useState<Category>("all");
  const [period, setPeriod] = useState<Period>("90d");
  const [page, setPage] = useState(1);
  const q = params.get("q") ?? "";
  const [search, setSearch] = useState(q);
  // A reference search always covers all time (references are unique; a period would only hide the match).
  const effectivePeriod: Period = q ? "all" : period;
  const data = useQuery(api.transactions.feed, { category, period: effectivePeriod, page, now, search: q || undefined });

  const sums = data
    ? [
        ["Total deposited", formatUsd(data.summary.depositedCents), "#3DDC97", ArrowDownToLine],
        ["Total withdrawn", formatUsd(data.summary.withdrawnCents), "#7AA2FF", ArrowUpFromLine],
        ["Earnings credited", formatUsd(data.summary.earningsCents), "#E8B86B", TrendingUp],
        ["Pending", formatUsd(data.summary.pendingCents), "#FF4D5E", Clock3],
      ] as const
    : null;

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {sums
          ? sums.map(([l, v, c, Icon]) => (
              <Card key={l} className="flex items-center gap-3.5 px-5 py-[18px]">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl" style={{ background: `${c}1f` }}>
                  <Icon className="size-[18px]" style={{ color: c }} aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-xs text-mv-muted">{l}</span>
                  <span className="mt-0.5 block font-display text-xl font-semibold tabular">{v}</span>
                </span>
              </Card>
            ))
          : [0, 1, 2, 3].map((i) => <SkeletonBlock key={i} className="h-[76px]" />)}
      </div>

      <Card className="pb-2 pt-5" aria-label="Transaction list">
        <div className="flex flex-col gap-3.5 px-4 sm:px-[22px] lg:flex-row lg:items-center lg:justify-between">
          <div role="tablist" aria-label="Type" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
            {TABS.map(([k, label]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={category === k}
                onClick={() => {
                  setCategory(k);
                  setPage(1);
                }}
                className={cn("shrink-0 rounded-[10px] px-3.5 py-[9px] text-[13px] font-semibold", category === k ? "bg-mv-crimson text-white" : "bg-white/4 text-mv-text-2 hover:text-mv-text")}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <form
              role="search"
              className="flex min-w-0 flex-1 items-center gap-2 rounded-[10px] border border-white/10 px-3 py-[9px] focus-within:border-mv-crimson"
              onSubmit={(e) => {
                e.preventDefault();
                setPage(1);
                router.replace(search.trim() ? `/dashboard/transactions?q=${encodeURIComponent(search.trim())}` : "/dashboard/transactions");
              }}
            >
              <Search className="size-4 text-mv-dim" aria-hidden="true" />
              <label htmlFor="tx-search" className="sr-only">
                Filter transactions by reference
              </label>
              <input id="tx-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Reference, e.g. DEP-000123" className="w-44 min-w-0 flex-1 bg-transparent text-[13px] focus:outline-none" />
            </form>
            <label className="flex items-center gap-2 rounded-[10px] border border-white/10 px-3 py-[9px] text-[13px] text-mv-text-2">
              <span>Period</span>
              <select
                value={effectivePeriod}
                disabled={Boolean(q)}
                onChange={(e) => {
                  setPeriod(e.target.value as Period);
                  setPage(1);
                }}
                className="bg-transparent font-semibold text-mv-text focus:outline-none"
              >
                <option value="30d">Last 30 days</option>
                <option value="90d">Last 90 days</option>
                <option value="year">This year</option>
                <option value="all">All time</option>
              </select>
            </label>
          </div>
        </div>

        {data === undefined ? (
          <SkeletonBlock className="mx-[22px] my-4 h-64" />
        ) : data.rows.length === 0 ? (
          <EmptyState icon={Receipt} title={q ? `No transactions match “${q}”` : "No transactions in this period"} body={q ? "Search uses the reference, like DEP-000123 or WDR-000045." : "Try a longer period or another type."} />
        ) : (
          <>
            {/* Mobile list */}
            <ul className="mt-3.5 md:hidden">
              {data.rows.map((r) => {
                const meta = CATEGORY_META[r.category] ?? CATEGORY_META.deposits;
                return (
                  <li key={`${r.kind}-${r.id}`}>
                    <Link href={r.href} className="flex items-center gap-3 border-t border-white/5 px-4 py-3.5">
                      <span className="grid size-9 shrink-0 place-items-center rounded-[11px]" style={{ background: meta.tint }}>
                        <meta.icon className="size-4" style={{ color: meta.color }} aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold">{r.title}</span>
                        <span className="block truncate text-xs text-mv-dim">
                          {r.subtitle} · {format(r.createdAt, "d MMM")}
                        </span>
                      </span>
                      <span className="text-right">
                        <span className={cn("block font-mono text-sm tabular", amountClass(r.amountCents, r.status))}>{formatUsd(r.amountCents, { sign: true })}</span>
                        <StatusPill tone={statusTone(r.status)} className="mt-1 px-2 py-0.5 text-[11px]">
                          {r.status}
                        </StatusPill>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            {/* Desktop table */}
            <div className="mt-3.5 hidden overflow-x-auto md:block">
              <table className="w-full min-w-[760px] border-collapse text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-[0.1em] text-mv-dim">
                    <th className="px-[22px] py-3 font-medium">Type</th>
                    <th className="px-3 py-3 font-medium">Reference</th>
                    <th className="px-3 py-3 font-medium">Date</th>
                    <th className="px-3 py-3 font-medium">Status</th>
                    <th className="px-[22px] py-3 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((r) => {
                    const meta = CATEGORY_META[r.category] ?? CATEGORY_META.deposits;
                    return (
                      <tr key={`${r.kind}-${r.id}`} className="cursor-pointer border-t border-white/5 transition-colors hover:bg-white/2.5" onClick={() => router.push(r.href)}>
                        <td className="px-[22px] py-3.5">
                          <span className="flex items-center gap-3">
                            <span className="grid size-9 shrink-0 place-items-center rounded-[11px]" style={{ background: meta.tint }}>
                              <meta.icon className="size-4" style={{ color: meta.color }} aria-hidden="true" />
                            </span>
                            <span>
                              <Link href={r.href} className="block font-semibold hover:underline" onClick={(e) => e.stopPropagation()}>
                                {r.title}
                              </Link>
                              <span className="block text-xs text-mv-dim">{r.subtitle}</span>
                            </span>
                          </span>
                        </td>
                        <td className="px-3 py-3.5 font-mono text-[13px] text-mv-muted">{r.ref}</td>
                        <td className="px-3 py-3.5 text-[13px] text-mv-muted">{format(r.createdAt, "d MMM yyyy, HH:mm")}</td>
                        <td className="px-3 py-3.5">
                          <StatusPill tone={statusTone(r.status)}>{r.status}</StatusPill>
                        </td>
                        <td className={cn("px-[22px] py-3.5 text-right font-mono tabular", amountClass(r.amountCents, r.status))}>{formatUsd(r.amountCents, { sign: true })}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 px-4 pb-2.5 pt-4 text-[13px] text-mv-muted sm:px-[22px]">
              <span>
                Showing {(data.page - 1) * 25 + 1}–{(data.page - 1) * 25 + data.rows.length} of {data.total}
              </span>
              <span className="flex flex-wrap gap-1.5">
                <Button variant="secondary" size="sm" disabled={data.page <= 1} onClick={() => setPage(data.page - 1)}>
                  ← Prev
                </Button>
                {Array.from({ length: data.pages }, (_, i) => i + 1)
                  .filter((p) => p === 1 || p === data.pages || Math.abs(p - data.page) <= 1)
                  .map((p) => (
                    <Button key={p} size="sm" variant={p === data.page ? "default" : "ghost"} aria-current={p === data.page ? "page" : undefined} onClick={() => setPage(p)}>
                      {p}
                    </Button>
                  ))}
                <Button variant="secondary" size="sm" disabled={data.page >= data.pages} onClick={() => setPage(data.page + 1)}>
                  Next →
                </Button>
              </span>
            </nav>
          </>
        )}
      </Card>
    </div>
  );
}
