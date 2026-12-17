"use client";

import { usePaginatedQuery, useQuery } from "convex/react";
import { format, formatDistanceToNowStrict } from "date-fns";
import { CircleSlash, Inbox } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { KycReviewPanel } from "@/components/admin/KycReviewPanel";
import { PortfolioAreaChart } from "@/components/charts/PortfolioAreaChart";
import { CopyButton, DEPOSIT_LABEL, depositTone } from "@/components/data/display";
import { Card, CardTitle, EmptyState, SkeletonBlock, StatusPill, type PillTone } from "@/components/dashboard/primitives";
import { INV_STATUS } from "@/components/investments/InvestmentsPage";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useMinuteNow } from "@/hooks/useMinuteNow";
import { countryName } from "@/lib/countries";
import { formatUsd } from "@/lib/format";
import { cn } from "@/lib/utils";
import { LEDGER_TYPE_LABEL, LedgerTable } from "../ledger/LedgerTable";
import { AdjustBalanceForm } from "./AdjustBalanceForm";
import { UserActions } from "./UserActions";
import { KYC_PILL } from "./UsersPage";

// docs/06 §3. Header + actions, then tabs. Each tab loads its own data when opened.
const TABS = ["overview", "kyc", "investments", "deposits", "withdrawals", "ledger", "referrals", "support", "emails"] as const;
type Tab = (typeof TABS)[number];
const TAB_LABEL: Record<Tab, string> = {
  overview: "Overview",
  kyc: "KYC",
  investments: "Investments",
  deposits: "Deposits",
  withdrawals: "Withdrawals",
  ledger: "Ledger",
  referrals: "Referrals",
  support: "Support",
  emails: "Emails",
};
const WD_TONE: Record<string, PillTone> = { pending: "pending", completed: "success", rejected: "danger", cancelled: "neutral" };

export function UserProfile({ userId }: { userId: string }) {
  const now = useMinuteNow();
  const p = useQuery(api.admin.users.get, { userId, now });
  const [tab, setTab] = useState<Tab>("overview");
  const [adjustOpen, setAdjustOpen] = useState(false);

  if (p === undefined) return <SkeletonBlock className="h-[640px]" />;
  if (p === null)
    return (
      <Card>
        <EmptyState icon={CircleSlash} title="User not found" action={<Button asChild variant="secondary"><Link href="/admin/users">All users</Link></Button>} />
      </Card>
    );
  const b = p.balances;
  const meta: Array<[string, ReactNode]> = [
    ["Ref", <span key="r" className="font-mono">{p.publicRef || "—"}</span>],
    ["Country", p.country ? countryName(p.country) : "—"],
    ["Phone", p.phone || "—"],
    ["Joined", format(p.joinedAt, "d MMM yyyy")],
    ["Last seen", p.lastSeenAt ? `${formatDistanceToNowStrict(p.lastSeenAt)} ago` : "—"],
    ["Referral code", p.referralCode ? <span key="c" className="font-mono">{p.referralCode}</span> : "—"],
    ["Referred by", p.referredBy ? <Link key="b" className="text-mv-rose hover:underline" href={`/admin/users/${p.referredBy.id}`}>{p.referredBy.name}</Link> : "—"],
    ["2FA", p.twoFactorEnabled ? "On" : "Off"],
  ];

  return (
    <div className="flex flex-col gap-5">
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <span className="grid size-14 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,#D7263D,#7A1020)] font-display text-xl font-semibold" aria-hidden="true">
              {p.initials}
            </span>
            <div className="min-w-0">
              <h2 className="truncate font-display text-xl font-semibold">{p.name}</h2>
              <p className="flex items-center gap-1.5 truncate text-sm text-mv-muted">
                {p.email}
                <CopyButton value={p.email} label="Copy email" className="size-7" />
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <StatusPill tone={KYC_PILL[p.kycStatus].tone}>KYC: {KYC_PILL[p.kycStatus].label}</StatusPill>
                {p.role === "admin" ? <StatusPill tone="info">Admin</StatusPill> : null}
                <StatusPill tone={p.status === "suspended" ? "danger" : "success"}>{p.status === "suspended" ? "Suspended" : "Active"}</StatusPill>
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-2 lg:items-end">
            {p.role === "user" && !p.isSelf ? (
              <div className="flex flex-wrap gap-2 self-start lg:self-end">
                <Button asChild variant="secondary" size="sm" className="border-white/12">
                  <Link href={`/admin/emails/new?userId=${p.id}`}>Send email</Link>
                </Button>
                <Button size="sm" onClick={() => setAdjustOpen(true)}>
                  Adjust balance
                </Button>
              </div>
            ) : null}
            <UserActions
              isSelf={p.isSelf}
              user={{ id: p.id, name: p.name, email: p.email, status: p.status, role: p.role, twoFactorEnabled: p.twoFactorEnabled, firstName: p.firstName, lastName: p.lastName, phone: p.phone, country: p.country }}
            />
          </div>
        </div>
        {p.status === "suspended" && p.suspendedReason ? (
          <p className="mt-4 rounded-xl border border-mv-danger/30 bg-mv-danger/6 px-4 py-3 text-sm text-mv-text-3">
            Suspended: {p.suspendedReason} <span className="text-mv-dim">({p.suspendedReasonVisible ? "shown to user" : "hidden from user"})</span>
          </p>
        ) : null}
        <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
          {meta.map(([k, v]) => (
            <div key={k} className="min-w-0">
              <dt className="text-xs text-mv-dim">{k}</dt>
              <dd className="mt-0.5 truncate">{v}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
        <div className="-mx-1 overflow-x-auto px-1">
          <TabsList className="w-max">
            {TABS.map((t) => (
              <TabsTrigger key={t} value={t}>
                {TAB_LABEL[t]}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="overview" className="mt-4 flex flex-col gap-5">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {(
              [
                ["Available", b.availableCents],
                ["Earnings", b.earningsCents],
                ["Invested", b.investedCents],
                ["Pending withdrawal", b.pendingWithdrawalCents],
                ["Lifetime deposited", b.lifetimeDepositedCents],
                ["Lifetime withdrawn", b.lifetimeWithdrawnCents],
                ["Lifetime earnings", b.lifetimeEarningsCents],
                ["Referral rewards", b.lifetimeReferralCents],
              ] as const
            ).map(([k, v], i) => (
              <Card key={k} className={cn("p-4", i >= 4 && "bg-mv-surface/60")}>
                <p className="text-xs text-mv-muted">{k}</p>
                <p className="mt-1.5 font-mono text-base tabular">{formatUsd(v)}</p>
              </Card>
            ))}
          </div>
          <div className="flex flex-col gap-5 xl:flex-row">
            <Card className="min-w-0 p-5 xl:flex-[2_1_0]">
              <CardTitle>Portfolio</CardTitle>
              <p className="mt-1 text-xs text-mv-muted">
                {p.activeInvestments.count} active investment{p.activeInvestments.count === 1 ? "" : "s"} · {formatUsd(p.activeInvestments.principalCents)} principal
              </p>
              <div className="mt-3">
                {p.series.length ? <PortfolioAreaChart data={p.series} height={200} /> : <p className="py-10 text-center text-sm text-mv-muted">No activity yet.</p>}
              </div>
            </Card>
            <Card className="min-w-0 py-2 xl:flex-[3_1_0]">
              <CardTitle className="px-5 pt-3">Recent ledger</CardTitle>
              {p.recent.length === 0 ? (
                <p className="px-5 py-6 text-sm text-mv-muted">No ledger entries yet.</p>
              ) : (
                <ul className="mt-2">
                  {p.recent.map((e) => (
                    <li key={e.id}>
                      <Link href={`/admin/transactions/${e.id}`} className="flex items-center gap-3 border-t border-white/5 px-5 py-3 text-sm hover:bg-white/3">
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold">{LEDGER_TYPE_LABEL[e.type]}</span>
                          <span className="block truncate text-xs text-mv-dim">
                            {e.ref} · {e.description}
                          </span>
                        </span>
                        <span className="text-xs text-mv-dim">{format(e.createdAt, "d MMM, HH:mm")}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="kyc" className="mt-4">
          {tab === "kyc" ? <KycTab userId={p.id} /> : null}
        </TabsContent>
        <TabsContent value="investments" className="mt-4">
          {tab === "investments" ? <InvestmentsTab userId={p.id} /> : null}
        </TabsContent>
        <TabsContent value="deposits" className="mt-4">
          {tab === "deposits" ? <DepositsTab userId={p.id} /> : null}
        </TabsContent>
        <TabsContent value="withdrawals" className="mt-4">
          {tab === "withdrawals" ? <WithdrawalsTab userId={p.id} /> : null}
        </TabsContent>
        <TabsContent value="ledger" className="mt-4">
          {tab === "ledger" ? <LedgerTab userId={p.id} /> : null}
        </TabsContent>
        <TabsContent value="referrals" className="mt-4">
          {tab === "referrals" ? <ReferralsTab userId={p.id} /> : null}
        </TabsContent>
        <TabsContent value="support" className="mt-4">
          {tab === "support" ? <SupportTab userId={p.id} /> : null}
        </TabsContent>
        <TabsContent value="emails" className="mt-4">
          {tab === "emails" ? <EmailsTab userId={p.id} /> : null}
        </TabsContent>
      </Tabs>

      <Sheet open={adjustOpen} onOpenChange={setAdjustOpen}>
        <SheetContent className="w-full overflow-y-auto border-white/10 bg-mv-surface sm:max-w-md">
          <SheetHeader>
            <SheetTitle className="font-display">Adjust {p.name}&apos;s balance</SheetTitle>
            <SheetDescription>
              Available {formatUsd(b.availableCents)} · Earnings {formatUsd(b.earningsCents)}
            </SheetDescription>
          </SheetHeader>
          <div className="px-4 pb-6">
            <AdjustBalanceForm user={{ id: p.id, name: p.name, availableCents: b.availableCents, earningsCents: b.earningsCents }} onDone={() => setAdjustOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

// ── Tabs ──────────────────────────────────────────────────────────────────────────────────────────

function TableCard({ children, empty, loading, more }: { children: ReactNode; empty: boolean; loading: boolean; more?: (() => void) | null }) {
  return (
    <Card className="py-2">
      {loading ? (
        <SkeletonBlock className="mx-5 my-3 h-40" />
      ) : empty ? (
        <EmptyState icon={Inbox} title="Nothing here yet" />
      ) : (
        <div className="overflow-x-auto">{children}</div>
      )}
      {more ? (
        <div className="px-5 py-3">
          <Button variant="ghost" size="sm" onClick={more}>
            Load more
          </Button>
        </div>
      ) : null}
    </Card>
  );
}
const th = "px-4 py-3 text-left text-[11px] font-medium uppercase tracking-[0.12em] text-mv-dim";
const td = "px-4 py-3";

function KycTab({ userId }: { userId: Id<"users"> }) {
  const rows = useQuery(api.admin.users.kyc, { userId });
  const [open, setOpen] = useState<Id<"kycSubmissions"> | null>(null);
  if (rows === undefined) return <SkeletonBlock className="h-40" />;
  if (rows.length === 0) return <Card><EmptyState icon={Inbox} title="No KYC submissions" /></Card>;
  const shown = open ?? rows[0].id;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {rows.map((s) => (
          <button key={s.id} type="button" aria-pressed={shown === s.id} onClick={() => setOpen(s.id)} className={cn("rounded-[10px] border px-3 py-2 text-left text-xs", shown === s.id ? "border-mv-crimson bg-mv-crimson/8" : "border-white/10")}>
            <span className="block font-semibold">{format(s.submittedAt, "d MMM yyyy")}</span>
            <span className="text-mv-muted">{KYC_PILL[s.status]?.label ?? s.status}</span>
          </button>
        ))}
      </div>
      <KycReviewPanel key={shown} submissionId={shown} />
    </div>
  );
}

function InvestmentsTab({ userId }: { userId: Id<"users"> }) {
  const { results, status, loadMore } = usePaginatedQuery(api.admin.users.investments, { userId }, { initialNumItems: 25 });
  return (
    <TableCard loading={status === "LoadingFirstPage"} empty={results.length === 0} more={status === "CanLoadMore" ? () => loadMore(25) : null}>
      <table className="w-full min-w-[680px] border-collapse text-sm">
        <thead>
          <tr>
            <th className={th}>Ref</th>
            <th className={th}>Plan</th>
            <th className={cn(th, "text-right")}>Principal</th>
            <th className={cn(th, "text-right")}>Earned</th>
            <th className={th}>Matures</th>
            <th className={th}>Status</th>
          </tr>
        </thead>
        <tbody>
          {results.map((i) => (
            <tr key={i.id} className="border-t border-white/5">
              <td className={td}>
                <Link href={`/admin/investments/${i.id}`} className="font-mono hover:underline">
                  {i.ref}
                </Link>
              </td>
              <td className={td}>{i.terms.name}</td>
              <td className={cn(td, "text-right font-mono tabular")}>{formatUsd(i.principalCents)}</td>
              <td className={cn(td, "text-right font-mono tabular")}>{formatUsd(i.paidEarningsCents)}</td>
              <td className={cn(td, "text-mv-muted")}>{format(i.endAt, "d MMM yyyy")}</td>
              <td className={td}>
                <StatusPill tone={INV_STATUS[i.status].tone}>{INV_STATUS[i.status].label}</StatusPill>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableCard>
  );
}

function DepositsTab({ userId }: { userId: Id<"users"> }) {
  const { results, status, loadMore } = usePaginatedQuery(api.admin.users.deposits, { userId }, { initialNumItems: 25 });
  return (
    <TableCard loading={status === "LoadingFirstPage"} empty={results.length === 0} more={status === "CanLoadMore" ? () => loadMore(25) : null}>
      <table className="w-full min-w-[640px] border-collapse text-sm">
        <thead>
          <tr>
            <th className={th}>Ref</th>
            <th className={th}>Coin</th>
            <th className={cn(th, "text-right")}>Claimed</th>
            <th className={cn(th, "text-right")}>Credited</th>
            <th className={th}>Date</th>
            <th className={th}>Status</th>
          </tr>
        </thead>
        <tbody>
          {results.map((d) => (
            <tr key={d.id} className="border-t border-white/5">
              <td className={td}>
                <Link href={`/admin/deposits/${d.id}`} className="font-mono hover:underline">
                  {d.ref}
                </Link>
              </td>
              <td className={cn(td, "text-mv-muted")}>
                {d.coin} · {d.network}
              </td>
              <td className={cn(td, "text-right font-mono tabular")}>{formatUsd(d.claimedCents)}</td>
              <td className={cn(td, "text-right font-mono tabular")}>{d.creditedCents === undefined ? "—" : formatUsd(d.creditedCents)}</td>
              <td className={cn(td, "text-mv-muted")}>{format(d.createdAt, "d MMM yyyy")}</td>
              <td className={td}>
                <StatusPill tone={depositTone(d.status)}>{DEPOSIT_LABEL[d.status]}</StatusPill>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableCard>
  );
}

function WithdrawalsTab({ userId }: { userId: Id<"users"> }) {
  const { results, status, loadMore } = usePaginatedQuery(api.admin.users.withdrawals, { userId }, { initialNumItems: 25 });
  return (
    <TableCard loading={status === "LoadingFirstPage"} empty={results.length === 0} more={status === "CanLoadMore" ? () => loadMore(25) : null}>
      <table className="w-full min-w-[640px] border-collapse text-sm">
        <thead>
          <tr>
            <th className={th}>Ref</th>
            <th className={th}>Coin</th>
            <th className={cn(th, "text-right")}>Amount</th>
            <th className={cn(th, "text-right")}>Net sent</th>
            <th className={th}>Date</th>
            <th className={th}>Status</th>
          </tr>
        </thead>
        <tbody>
          {results.map((w) => (
            <tr key={w.id} className="border-t border-white/5">
              <td className={td}>
                <Link href={`/admin/withdrawals/${w.id}`} className="font-mono hover:underline">
                  {w.ref}
                </Link>
              </td>
              <td className={cn(td, "text-mv-muted")}>
                {w.coin} · {w.network}
              </td>
              <td className={cn(td, "text-right font-mono tabular")}>{formatUsd(w.amountCents)}</td>
              <td className={cn(td, "text-right font-mono tabular")}>{formatUsd(w.netCents)}</td>
              <td className={cn(td, "text-mv-muted")}>{format(w.createdAt, "d MMM yyyy")}</td>
              <td className={td}>
                <StatusPill tone={WD_TONE[w.status] ?? "neutral"}>{w.status[0].toUpperCase() + w.status.slice(1)}</StatusPill>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableCard>
  );
}

function LedgerTab({ userId }: { userId: Id<"users"> }) {
  const { results, status, loadMore } = usePaginatedQuery(api.admin.users.ledger, { userId }, { initialNumItems: 25 });
  return (
    <TableCard loading={status === "LoadingFirstPage"} empty={results.length === 0} more={status === "CanLoadMore" ? () => loadMore(25) : null}>
      <LedgerTable rows={results} showUser={false} showAfter />
    </TableCard>
  );
}

function ReferralsTab({ userId }: { userId: Id<"users"> }) {
  const rows = useQuery(api.admin.users.referrals, { userId });
  return (
    <TableCard loading={rows === undefined} empty={(rows ?? []).length === 0}>
      <table className="w-full min-w-[560px] border-collapse text-sm">
        <thead>
          <tr>
            <th className={th}>Referred user</th>
            <th className={th}>Joined</th>
            <th className={th}>KYC</th>
            <th className={cn(th, "text-right")}>Reward</th>
          </tr>
        </thead>
        <tbody>
          {(rows ?? []).map((r) => (
            <tr key={r.id} className="border-t border-white/5">
              <td className={td}>
                <Link href={`/admin/users/${r.id}`} className="font-semibold hover:underline">
                  {r.name}
                </Link>
                <span className="block text-xs text-mv-dim">{r.email}</span>
              </td>
              <td className={cn(td, "text-mv-muted")}>{format(r.joinedAt, "d MMM yyyy")}</td>
              <td className={td}>
                <StatusPill tone={KYC_PILL[r.kycStatus].tone}>{KYC_PILL[r.kycStatus].label}</StatusPill>
              </td>
              <td className={cn(td, "text-right font-mono tabular")}>{r.rewardCents === null ? "—" : formatUsd(r.rewardCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableCard>
  );
}

function SupportTab({ userId }: { userId: Id<"users"> }) {
  const rows = useQuery(api.admin.users.tickets, { userId });
  return (
    <TableCard loading={rows === undefined} empty={(rows ?? []).length === 0}>
      <table className="w-full min-w-[560px] border-collapse text-sm">
        <thead>
          <tr>
            <th className={th}>Ticket</th>
            <th className={th}>Subject</th>
            <th className={th}>Last message</th>
            <th className={th}>Status</th>
          </tr>
        </thead>
        <tbody>
          {(rows ?? []).map((t) => (
            <tr key={t.id} className="border-t border-white/5">
              <td className={cn(td, "font-mono")}>T-{t.number}</td>
              <td className={td}>{t.subject}</td>
              <td className={cn(td, "text-mv-muted")}>{format(t.lastMessageAt, "d MMM yyyy, HH:mm")}</td>
              <td className={td}>
                <StatusPill tone={t.status === "open" ? "pending" : t.status === "answered" ? "info" : "neutral"}>{t.status[0].toUpperCase() + t.status.slice(1)}</StatusPill>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableCard>
  );
}

function EmailsTab({ userId }: { userId: Id<"users"> }) {
  const { results, status, loadMore } = usePaginatedQuery(api.admin.users.emails, { userId }, { initialNumItems: 25 });
  return (
    <TableCard loading={status === "LoadingFirstPage"} empty={results.length === 0} more={status === "CanLoadMore" ? () => loadMore(25) : null}>
      <table className="w-full min-w-[520px] border-collapse text-sm">
        <thead>
          <tr>
            <th className={th}>Email</th>
            <th className={th}>Sent</th>
            <th className={th}>Status</th>
          </tr>
        </thead>
        <tbody>
          {results.map((d) => (
            <tr key={d.id} className="border-t border-white/5">
              <td className={cn(td, "font-mono text-xs")}>{d.campaignId ? `Campaign · ${d.template}` : d.template}</td>
              <td className={cn(td, "text-mv-muted")}>{format(d.createdAt, "d MMM yyyy, HH:mm")}</td>
              <td className={td}>
                <StatusPill tone={d.status === "sent" ? "success" : d.status === "failed" ? "danger" : "neutral"}>{d.status[0].toUpperCase() + d.status.slice(1)}</StatusPill>
                {d.error ? <span className="block text-xs text-mv-dim">{d.error}</span> : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableCard>
  );
}
