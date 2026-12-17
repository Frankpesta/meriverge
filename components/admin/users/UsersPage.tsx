"use client";

import { usePaginatedQuery, useQuery } from "convex/react";
import { format, formatDistanceToNowStrict } from "date-fns";
import { Search, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Card, EmptyState, SkeletonBlock, StatusPill, type PillTone } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { formatUsd } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AdjustBalanceForm } from "./AdjustBalanceForm";
import { UserActions } from "./UserActions";

// docs/06 §2 + AdminUsers.dc.html: filter chips, search, table; quick-view panel with balance adjust at ≥ 1280px.
type Filter = "all" | "kyc_pending" | "kyc_approved" | "investors" | "suspended" | "admins";
const FILTERS: Array<[Filter, string]> = [
  ["all", "All"],
  ["kyc_pending", "KYC pending"],
  ["kyc_approved", "KYC approved"],
  ["investors", "Active investors"],
  ["suspended", "Suspended"],
  ["admins", "Admins"],
];

export const KYC_PILL: Record<string, { tone: PillTone; label: string }> = {
  approved: { tone: "success", label: "Approved" },
  pending: { tone: "pending", label: "Pending" },
  not_submitted: { tone: "neutral", label: "Not submitted" },
  rejected: { tone: "danger", label: "Rejected" },
};

const fmtCount = (n: number) => (n > 1000 ? "1,000+" : n.toLocaleString("en-US"));

export function UsersPage() {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("all");
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Id<"users"> | null>(null);
  const counts = useQuery(api.admin.users.counts, {});
  const { results, status, loadMore } = usePaginatedQuery(api.admin.users.list, { filter, search: search || undefined }, { initialNumItems: 25 });
  const current = results.find((r) => r.id === selected) ?? results[0];

  function open(id: Id<"users">) {
    // Quick view on wide screens; the full profile otherwise (docs/06 §0 mobile rule).
    if (window.matchMedia("(min-width: 1280px)").matches) setSelected(id);
    else router.push(`/admin/users/${id}`);
  }

  return (
    <div className="flex flex-col items-start gap-5 xl:flex-row">
      <Card className="w-full min-w-0 py-2 xl:flex-[2_1_600px]" aria-label="User list">
        <div className="flex flex-wrap items-center gap-2 px-5 pb-2 pt-3.5">
          {FILTERS.map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={filter === k}
              onClick={() => {
                setFilter(k);
                setSelected(null);
              }}
              className={cn("rounded-[9px] px-[13px] py-2 text-[13px] font-semibold", filter === k ? "bg-mv-crimson text-white" : "bg-white/4 text-mv-text-2 hover:text-mv-text")}
            >
              {label}
              {counts ? ` · ${fmtCount(counts[k])}` : ""}
            </button>
          ))}
        </div>
        <form
          role="search"
          className="mx-5 my-2 flex items-center gap-2 rounded-[10px] border border-white/10 px-3 py-[9px] focus-within:border-mv-crimson"
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(input.trim());
            setSelected(null);
          }}
        >
          <Search className="size-4 text-mv-dim" aria-hidden="true" />
          <label htmlFor="user-search" className="sr-only">
            Search users by name, email or reference
          </label>
          <input id="user-search" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Name, email or MV- reference" className="min-w-0 flex-1 bg-transparent text-sm focus:outline-none" />
          {search ? (
            <button
              type="button"
              className="text-xs font-semibold text-mv-rose"
              onClick={() => {
                setInput("");
                setSearch("");
              }}
            >
              Clear
            </button>
          ) : null}
        </form>
        {status === "LoadingFirstPage" ? (
          <SkeletonBlock className="mx-5 my-3 h-64" />
        ) : results.length === 0 ? (
          <EmptyState icon={Users} title="No users match" body={search ? "Try a full email address or an MV- reference." : undefined} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] border-collapse text-sm">
              <thead className="sticky top-0 bg-mv-surface">
                <tr className="text-left text-[11px] uppercase tracking-[0.12em] text-mv-dim">
                  <th className="px-5 py-3 font-medium">User</th>
                  <th className="px-2.5 py-3 font-medium">Ref</th>
                  <th className="px-2.5 py-3 font-medium">KYC</th>
                  <th className="px-2.5 py-3 text-right font-medium">Available</th>
                  <th className="px-2.5 py-3 text-right font-medium">Invested</th>
                  <th className="px-2.5 py-3 font-medium">Joined</th>
                  <th className="px-2.5 py-3 font-medium">Last seen</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {results.map((u) => {
                  const on = current?.id === u.id && selected !== null;
                  return (
                    <tr
                      key={u.id}
                      onClick={() => open(u.id)}
                      className={cn("cursor-pointer border-t border-white/5 transition-colors hover:bg-white/3", on && "bg-mv-crimson/8 shadow-[inset_3px_0_0_#FF4D5E]")}
                    >
                      <td className="px-5 py-[13px]">
                        <span className="flex items-center gap-3">
                          <span className="grid size-[34px] shrink-0 place-items-center rounded-full bg-[#1C2230] text-xs font-bold text-mv-rose" aria-hidden="true">
                            {u.initials}
                          </span>
                          <span className="min-w-0">
                            <Link href={`/admin/users/${u.id}`} onClick={(e) => e.stopPropagation()} className="block font-semibold hover:underline">
                              {u.name}
                            </Link>
                            <span className="block truncate text-xs text-mv-dim">{u.email}</span>
                          </span>
                        </span>
                      </td>
                      <td className="px-2.5 py-[13px] font-mono text-xs text-mv-muted">{u.publicRef || "—"}</td>
                      <td className="px-2.5 py-[13px]">
                        <StatusPill tone={KYC_PILL[u.kycStatus].tone}>{KYC_PILL[u.kycStatus].label}</StatusPill>
                      </td>
                      <td className="px-2.5 py-[13px] text-right font-mono tabular">{formatUsd(u.availableCents + u.earningsCents)}</td>
                      <td className="px-2.5 py-[13px] text-right font-mono tabular text-mv-muted">{formatUsd(u.investedCents)}</td>
                      <td className="px-2.5 py-[13px] text-[13px] text-mv-muted">{format(u.joinedAt, "d MMM yyyy")}</td>
                      <td className="px-2.5 py-[13px] text-[13px] text-mv-muted">{u.lastSeenAt ? `${formatDistanceToNowStrict(u.lastSeenAt)} ago` : "—"}</td>
                      <td className="px-5 py-[13px]">
                        {u.role === "admin" ? (
                          <StatusPill tone="info">Admin</StatusPill>
                        ) : u.status === "suspended" ? (
                          <StatusPill tone="danger">Suspended</StatusPill>
                        ) : (
                          <StatusPill tone="success">Active</StatusPill>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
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

      {current ? (
        <Card className="hidden w-full min-w-0 p-6 xl:sticky xl:top-6 xl:block xl:flex-[1_1_340px]" aria-label="User detail">
          <div className="flex items-center gap-3.5">
            <span className="grid size-[52px] shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,#D7263D,#7A1020)] font-display text-lg font-semibold" aria-hidden="true">
              {current.initials}
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-[19px] font-semibold">{current.name}</p>
              <p className="truncate text-[13px] text-mv-dim">{current.email}</p>
            </div>
          </div>
          <div className="mt-[18px] grid grid-cols-3 gap-2">
            {[
              ["Available", current.availableCents],
              ["Invested", current.investedCents],
              ["Earnings", current.earningsCents],
            ].map(([k, v]) => (
              <div key={k as string} className="rounded-xl bg-white/3.5 p-3">
                <p className="text-[11px] text-mv-muted">{k}</p>
                <p className="mt-1 font-mono text-sm tabular">{formatUsd(v as number)}</p>
              </div>
            ))}
          </div>
          {current.role === "user" ? (
            <AdjustBalanceForm
              key={current.id}
              className="mt-5"
              user={{ id: current.id, name: current.name, availableCents: current.availableCents, earningsCents: current.earningsCents }}
            />
          ) : (
            <p className="mt-5 text-sm text-mv-muted">Admin accounts don&apos;t hold balances.</p>
          )}
          <div className="mt-4 flex flex-col gap-3">
            <Button asChild variant="secondary" size="sm" className="self-start border-white/12">
              <Link href={`/admin/users/${current.id}`}>Open full profile</Link>
            </Button>
            <QuickActions userId={current.id} />
          </div>
        </Card>
      ) : null}
    </div>
  );
}

/** The row data doesn't carry 2FA state, so the quick view reads the profile for its action buttons. */
function QuickActions({ userId }: { userId: Id<"users"> }) {
  const [now] = useState(() => Math.floor(Date.now() / 60_000) * 60_000);
  const p = useQuery(api.admin.users.get, { userId, now });
  if (!p) return null;
  return <UserActions compact isSelf={p.isSelf} user={{ id: p.id, name: p.name, email: p.email, status: p.status, role: p.role, twoFactorEnabled: p.twoFactorEnabled }} />;
}
