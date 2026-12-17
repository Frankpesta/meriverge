"use client";

import { usePaginatedQuery, useQuery } from "convex/react";
import { ArrowLeftRight, CircleSlash, Search } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { RefCode } from "@/components/data/display";
import { Card, CardTitle, EmptyState, SkeletonBlock } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { LedgerType } from "@/convex/lib/validators";
import { format } from "date-fns";
import { formatUsd, parseUsdToCents } from "@/lib/format";
import { Delta, LEDGER_TYPE_LABEL, LedgerTable } from "./LedgerTable";

// docs/06 §10 global ledger: filters (type, dates, user, amount range, ref) + totals for the current filter.
const sel = "min-h-10 rounded-[10px] border border-white/12 bg-mv-ink-2 px-3 text-sm";
const DAY = 86_400_000;

export function AdminLedger({ userId }: { userId?: string }) {
  const params = useSearchParams();
  const [type, setType] = useState<LedgerType | "">("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [refInput, setRefInput] = useState(params.get("ref") ?? "");
  const [ref, setRef] = useState(params.get("ref") ?? "");
  const filters = {
    type: type || undefined,
    from: from ? Date.parse(`${from}T00:00:00Z`) : undefined,
    to: to ? Date.parse(`${to}T00:00:00Z`) + DAY : undefined,
    userId: userId as Id<"users"> | undefined,
    minCents: parseUsdToCents(min) ?? undefined,
    maxCents: parseUsdToCents(max) ?? undefined,
    search: ref || undefined,
  };
  const { results, status, loadMore } = usePaginatedQuery(api.admin.transactions.list, filters, { initialNumItems: 25 });
  const totals = useQuery(api.admin.transactions.totals, filters);

  return (
    <div className="flex flex-col gap-5">
      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-end gap-2.5">
          <form
            role="search"
            className="flex min-h-10 min-w-[200px] flex-1 items-center gap-2 rounded-[10px] border border-white/12 px-3 focus-within:border-mv-crimson"
            onSubmit={(e) => {
              e.preventDefault();
              setRef(refInput.trim());
            }}
          >
            <Search className="size-4 text-mv-dim" aria-hidden="true" />
            <label htmlFor="ledger-ref" className="sr-only">
              Search by reference
            </label>
            <input id="ledger-ref" value={refInput} onChange={(e) => setRefInput(e.target.value)} placeholder="Reference, e.g. ADJ-000012" className="min-w-0 flex-1 bg-transparent text-sm focus:outline-none" />
          </form>
          <select aria-label="Type" value={type} onChange={(e) => setType(e.target.value as LedgerType | "")} className={sel}>
            <option value="">All types</option>
            {Object.entries(LEDGER_TYPE_LABEL).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
          <label className="flex flex-col text-[11px] uppercase tracking-[0.12em] text-mv-dim">
            From
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={sel} />
          </label>
          <label className="flex flex-col text-[11px] uppercase tracking-[0.12em] text-mv-dim">
            To
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={sel} />
          </label>
          <label className="flex flex-col text-[11px] uppercase tracking-[0.12em] text-mv-dim">
            Min $
            <input inputMode="decimal" value={min} onChange={(e) => setMin(e.target.value)} className={`${sel} w-24`} />
          </label>
          <label className="flex flex-col text-[11px] uppercase tracking-[0.12em] text-mv-dim">
            Max $
            <input inputMode="decimal" value={max} onChange={(e) => setMax(e.target.value)} className={`${sel} w-24`} />
          </label>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {(
          [
            ["Entries", totals ? `${totals.count.toLocaleString("en-US")}${totals.capped ? "+" : ""}` : "—"],
            ["Δ Available", totals ? <Delta key="a" cents={totals.dAvailable} /> : "—"],
            ["Δ Earnings", totals ? <Delta key="e" cents={totals.dEarnings} /> : "—"],
            ["Δ Invested", totals ? <Delta key="i" cents={totals.dInvested} /> : "—"],
            ["Δ Pending", totals ? <Delta key="p" cents={totals.dPendingWithdrawal} /> : "—"],
          ] as const
        ).map(([k, v]) => (
          <Card key={k} className="p-4">
            <p className="text-xs text-mv-muted">{k}</p>
            <p className="mt-1.5 text-base">{v}</p>
          </Card>
        ))}
      </div>
      {totals?.capped ? <p className="-mt-2 text-xs text-mv-pill-pending">Totals cover the newest 5,000 matching entries. Narrow the filter for exact figures.</p> : null}

      <Card className="py-2">
        {status === "LoadingFirstPage" ? (
          <SkeletonBlock className="mx-5 my-3 h-64" />
        ) : results.length === 0 ? (
          <EmptyState icon={ArrowLeftRight} title="No ledger entries match" />
        ) : (
          <div className="overflow-x-auto">
            <LedgerTable rows={results} />
          </div>
        )}
        {status === "CanLoadMore" ? (
          <div className="px-5 py-3">
            <Button variant="ghost" size="sm" onClick={() => loadMore(25)}>
              Load more
            </Button>
          </div>
        ) : null}
      </Card>
    </div>
  );
}

export function AdminLedgerEntry({ entryId }: { entryId: string }) {
  const e = useQuery(api.admin.transactions.get, { entryId });
  if (e === undefined) return <SkeletonBlock className="h-[520px]" />;
  if (e === null)
    return (
      <Card>
        <EmptyState icon={CircleSlash} title="Entry not found" action={<Button asChild variant="secondary"><Link href="/admin/transactions">Global ledger</Link></Button>} />
      </Card>
    );
  const buckets = [
    ["Available", "available", e.dAvailable],
    ["Earnings", "earnings", e.dEarnings],
    ["Invested", "invested", e.dInvested],
    ["Pending withdrawal", "pendingWithdrawal", e.dPendingWithdrawal],
  ] as const;
  return (
    <div className="flex max-w-[960px] flex-col gap-5">
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.12em] text-mv-dim">{LEDGER_TYPE_LABEL[e.type]}</p>
            <RefCode value={e.ref} className="mt-1" />
            <p className="mt-2 text-sm text-mv-muted">{e.description}</p>
          </div>
          <div className="text-right text-sm">
            <Link href={`/admin/users/${e.user.id}`} className="font-semibold hover:underline">
              {e.user.name}
            </Link>
            <p className="text-xs text-mv-dim">{e.user.email}</p>
            <p className="mt-1 text-xs text-mv-dim">{format(e.createdAt, "d MMM yyyy, HH:mm:ss")}</p>
            <p className="text-xs text-mv-dim">By {e.createdBy ?? "System"}</p>
          </div>
        </div>
      </Card>
      {e.adjustment ? (
        <Card className="border-mv-gold/30 p-5 sm:p-6">
          <CardTitle>Adjustment (admin only)</CardTitle>
          <dl className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-mv-dim">Internal reason</dt>
              <dd className="mt-0.5">{e.adjustment.reason}</dd>
            </div>
            <div>
              <dt className="text-xs text-mv-dim">Made by</dt>
              <dd className="mt-0.5">{e.adjustment.admin}</dd>
            </div>
            <div>
              <dt className="text-xs text-mv-dim">Shown to user</dt>
              <dd className="mt-0.5">{e.adjustment.userFacingNote || "“Balance adjustment”"}</dd>
            </div>
            <div>
              <dt className="text-xs text-mv-dim">User notified</dt>
              <dd className="mt-0.5">{e.adjustment.notifyUser ? "Yes" : "No"}</dd>
            </div>
          </dl>
        </Card>
      ) : null}
      <Card className="py-2">
        <CardTitle className="px-5 pt-3 sm:px-6">Balances before → after</CardTitle>
        <div className="overflow-x-auto">
          <table className="mt-2 w-full min-w-[440px] border-collapse text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-[0.12em] text-mv-dim">
                <th className="px-5 py-2.5 font-medium sm:px-6">Bucket</th>
                <th className="px-2.5 py-2.5 text-right font-medium">Before</th>
                <th className="px-2.5 py-2.5 text-right font-medium">Change</th>
                <th className="px-5 py-2.5 text-right font-medium sm:px-6">After</th>
              </tr>
            </thead>
            <tbody>
              {buckets.map(([label, k, d]) => (
                <tr key={k} className="border-t border-white/5">
                  <td className="px-5 py-2.5 sm:px-6">{label}</td>
                  <td className="px-2.5 py-2.5 text-right font-mono tabular text-mv-muted">{formatUsd(e.before[k])}</td>
                  <td className="px-2.5 py-2.5 text-right">
                    <Delta cents={d} />
                  </td>
                  <td className="px-5 py-2.5 text-right font-mono tabular sm:px-6">{formatUsd(e.after[k])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="flex flex-wrap gap-2.5">
        <Button asChild variant="secondary">
          <Link href={`/admin/users/${e.user.id}`}>View user</Link>
        </Button>
        {e.links.depositId ? (
          <Button asChild variant="secondary">
            <Link href={`/admin/deposits/${e.links.depositId}`}>View deposit</Link>
          </Button>
        ) : null}
        {e.links.withdrawalId ? (
          <Button asChild variant="secondary">
            <Link href={`/admin/withdrawals/${e.links.withdrawalId}`}>View withdrawal</Link>
          </Button>
        ) : null}
        {e.links.investmentId ? (
          <Button asChild variant="secondary">
            <Link href={`/admin/investments/${e.links.investmentId}`}>View investment</Link>
          </Button>
        ) : null}
      </div>
    </div>
  );
}
