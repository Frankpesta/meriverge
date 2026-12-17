"use client";

import { useQuery } from "convex/react";
import { format, formatDistanceToNowStrict, isToday, isYesterday } from "date-fns";
import { ArrowDownToLine, ArrowUpFromLine, Layers, LineChart as LineIcon, TrendingUp, Users, Wallet } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { AllocationDonut } from "@/components/charts/AllocationDonut";
import { EarningsBars } from "@/components/charts/EarningsBars";
import { PortfolioAreaChart } from "@/components/charts/PortfolioAreaChart";
import { Sparkline } from "@/components/charts/Sparkline";
import { CopyButton } from "@/components/data/display";
import { Card, CardTitle, EmptyState, SkeletonBlock, StatusPill } from "@/components/dashboard/primitives";
import { PAYOUT_LABEL, SERVICE_META } from "@/components/plans/format";
import { amountClass, CATEGORY_META, statusTone } from "@/components/transactions/rowMeta";
import { api } from "@/convex/_generated/api";
import { useMinuteNow } from "@/hooks/useMinuteNow";
import { formatBps, formatUsd } from "@/lib/format";
import { cn } from "@/lib/utils";

// docs/05 §2 + Dash.dc.html (desktop) + MobileDash.dc.html (< 1024).
const DAY = 86_400_000;
const RANGES = [
  ["7D", 7],
  ["1M", 30],
  ["3M", 90],
  ["1Y", 365],
  ["ALL", Infinity],
] as const;

const when = (t: number) => (isToday(t) ? `Today, ${format(t, "HH:mm")}` : isYesterday(t) ? "Yesterday" : format(t, "d MMM yyyy"));
const pct = (n: number) => `${n >= 0 ? "▲" : "▼"} ${Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: 1 })}%`;

export function DashboardHome({ siteUrl }: { siteUrl: string }) {
  const now = useMinuteNow();
  const data = useQuery(api.dashboard.home, { now });
  const [range, setRange] = useState<(typeof RANGES)[number][0]>("1M");

  const view = useMemo(() => {
    if (!data) return null;
    const days = RANGES.find(([k]) => k === range)![1];
    const series = days === Infinity ? data.series : data.series.filter((p) => p.t >= now - days * DAY);
    const growth = series.length > 1 && series[0].total > 0 ? ((series.at(-1)!.total - series[0].total) / series[0].total) * 100 : null;
    const last30 = data.series.slice(-30);
    return { series, growth, last30 };
  }, [data, range, now]);

  if (data === undefined || view === null) {
    return (
      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <SkeletonBlock key={i} className="h-[130px]" />
          ))}
        </div>
        <SkeletonBlock className="h-[360px]" />
      </div>
    );
  }
  const b = data.balances;
  const link = `${siteUrl.replace(/\/$/, "")}/r/${data.referral.code}`;

  const kpis = [
    { label: "Total balance", value: formatUsd(b.totalCents), note: b.totalChangePct === null ? "All buckets combined" : `${pct(b.totalChangePct)} this month`, noteGood: (b.totalChangePct ?? 0) >= 0 && b.totalChangePct !== null, color: "#FF4D5E", icon: Wallet, spark: view.last30.map((p) => p.total) },
    { label: "Available", value: formatUsd(b.withdrawableCents), note: "Ready to invest or withdraw", noteGood: false, color: "#7AA2FF", icon: ArrowDownToLine, spark: view.last30.map((p) => p.available) },
    { label: "Invested", value: formatUsd(b.investedCents), note: `${b.activePlans} active plan${b.activePlans === 1 ? "" : "s"}`, noteGood: false, color: "#E8B86B", icon: Layers, spark: view.last30.map((p) => p.invested) },
    { label: "Total earnings", value: formatUsd(b.lifetimeEarningsCents), note: `▲ ${formatUsd(b.earningsThisMonthCents)} this month`, noteGood: b.earningsThisMonthCents > 0, color: "#3DDC97", icon: TrendingUp, spark: view.last30.map((p) => p.earned) },
  ];

  const actions = [
    { label: "Deposit", href: "/dashboard/deposit", icon: ArrowDownToLine, primary: true },
    { label: "Withdraw", href: "/dashboard/withdraw", icon: ArrowUpFromLine },
    { label: "Invest", href: "/dashboard/plans", icon: Layers },
    { label: "Refer", href: "/dashboard/referrals", icon: Users },
  ];

  const portfolio = (
    <Card className="w-full min-w-0 p-5 sm:p-6 xl:flex-[2_1_560px]" aria-label="Portfolio growth">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[13px] text-mv-muted">Portfolio value</p>
          <p className="mt-1.5 flex flex-wrap items-baseline gap-3">
            <span className="font-display text-[26px] font-semibold tabular sm:text-[30px]">{formatUsd(b.totalCents)}</span>
            {view.growth !== null ? (
              <span className={cn("text-[13px] font-semibold", view.growth >= 0 ? "text-mv-signal" : "text-mv-danger")}>
                {pct(view.growth)} · {range}
              </span>
            ) : null}
          </p>
        </div>
        <div role="tablist" aria-label="Range" className="flex gap-1 rounded-xl bg-white/4 p-1">
          {RANGES.map(([k]) => (
            <button key={k} type="button" role="tab" aria-selected={range === k} onClick={() => setRange(k)} className={cn("min-h-9 rounded-[9px] px-3 text-[13px] font-semibold", range === k ? "bg-mv-crimson text-white" : "text-mv-muted hover:text-mv-text")}>
              {k}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-3.5 flex gap-[18px] text-xs text-mv-muted">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px] bg-mv-ember" aria-hidden="true" /> Portfolio value
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3.5 border-t-2 border-dashed border-mv-gold" aria-hidden="true" /> Amount invested
        </span>
      </div>
      <div className="mt-2">
        {data.series.length === 0 ? (
          <EmptyState icon={LineIcon} title="Your chart starts with your first deposit" action={<Link href="/dashboard/deposit" className="font-semibold text-mv-rose hover:underline">Make a deposit</Link>} />
        ) : (
          <PortfolioAreaChart data={view.series} height={250} />
        )}
      </div>
    </Card>
  );

  const allocation = (
    <Card className="w-full min-w-0 p-5 sm:p-6 xl:flex-[1_1_300px]" aria-label="Allocation">
      <div className="flex items-center justify-between">
        <CardTitle className="text-[17px]">Allocation</CardTitle>
        <span className="text-xs text-mv-dim">By service</span>
      </div>
      <div className="mt-5">
        <AllocationDonut data={data.allocation} />
      </div>
    </Card>
  );

  const earnings = (
    <Card className="w-full min-w-0 p-5 sm:p-6 xl:flex-[1_1_420px]" aria-label="Monthly earnings">
      <div className="flex items-start justify-between gap-3">
        <div>
          <CardTitle className="text-[17px]">Earnings</CardTitle>
          <p className="mt-1 text-[13px] text-mv-muted">Credited per month, {new Date(now).getUTCFullYear()}</p>
        </div>
        <span className="font-mono text-[15px] text-mv-signal tabular">{formatUsd(data.monthlyEarnings.reduce((s, m) => s + m.cents, 0))}</span>
      </div>
      <div className="mt-4">
        <EarningsBars data={data.monthlyEarnings} currentMonth={new Date(now).getUTCMonth()} />
      </div>
    </Card>
  );

  const active = (
    <Card className="w-full min-w-0 p-5 sm:p-6 xl:flex-[1_1_420px]" aria-label="Active investments">
      <div className="flex items-center justify-between">
        <CardTitle className="text-[17px]">Active investments</CardTitle>
        <Link href="/dashboard/plans" className="text-[13px] font-semibold text-mv-rose hover:underline">
          New plan →
        </Link>
      </div>
      {data.investments.length === 0 ? (
        <EmptyState icon={Layers} title="No active plans" body="Pick a fixed-rate plan to start earning." />
      ) : (
        <div className="mt-[18px] flex flex-col gap-3.5">
          {data.investments.map((v) => {
            const pctDone = Math.min(100, Math.max(0, ((now - v.startAt) / (v.endAt - v.startAt)) * 100));
            const daysLeft = Math.max(0, Math.ceil((v.endAt - now) / DAY));
            return (
              <Link key={v.id} href={`/dashboard/investments/${v.id}`} className="rounded-[14px] border border-white/5 bg-white/2.5 p-4 hover:border-white/10">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-semibold">{v.name}</p>
                    <p className="mt-0.5 text-xs text-mv-dim">
                      {SERVICE_META[v.service].label} · {PAYOUT_LABEL[v.payoutFrequency as keyof typeof PAYOUT_LABEL]}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm tabular">{formatUsd(v.principalCents)}</p>
                    <p className="mt-0.5 text-xs text-mv-signal">+{formatUsd(v.paidEarningsCents)} earned</p>
                  </div>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/6" aria-hidden="true">
                  <div className="h-full rounded-full" style={{ width: `${pctDone}%`, background: SERVICE_META[v.service].color }} />
                </div>
                <div className="mt-2 flex justify-between text-xs text-mv-dim">
                  <span>
                    {daysLeft} day{daysLeft === 1 ? "" : "s"} left
                  </span>
                  <span>{v.autoReinvest ? "Auto-reinvest on" : "Principal returns at maturity"}</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </Card>
  );

  const recent = (
    <Card className="w-full min-w-0 pb-2 pt-5 sm:pt-6 xl:flex-[2_1_560px]" aria-label="Recent transactions">
      <div className="flex items-center justify-between px-5 sm:px-6">
        <CardTitle className="text-[17px]">Recent transactions</CardTitle>
        <Link href="/dashboard/transactions" className="text-[13px] font-semibold text-mv-rose hover:underline">
          View all →
        </Link>
      </div>
      {data.recent.length === 0 ? (
        <EmptyState icon={ArrowDownToLine} title="No activity yet" body="Deposits, investments and earnings will show up here." />
      ) : (
        <ul className="mt-3">
          {data.recent.map((r) => {
            const meta = CATEGORY_META[r.category] ?? CATEGORY_META.deposits;
            const Icon = meta.icon;
            return (
              <li key={`${r.id}`}>
                <Link href={r.href} className="flex items-center gap-3 border-t border-white/5 px-5 py-3.5 hover:bg-white/2.5 sm:px-6">
                  <span className="grid size-9 shrink-0 place-items-center rounded-[11px]" style={{ background: meta.tint }}>
                    <Icon className="size-4" style={{ color: meta.color }} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{r.title}</span>
                    <span className="block truncate text-xs text-mv-dim">
                      {r.subtitle} · {when(r.createdAt)}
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
      )}
    </Card>
  );

  const side = (
    <div className="flex w-full min-w-0 flex-col gap-5 xl:flex-[1_1_300px]">
      <Card className="p-[22px]" aria-label="Quick actions">
        <CardTitle className="text-[17px]">Quick actions</CardTitle>
        <div className="mt-4 grid grid-cols-3 gap-2.5">
          {actions.slice(0, 3).map((a) => (
            <Link key={a.label} href={a.href} className={cn("rounded-[14px] border border-white/6 px-2 py-4 text-center text-[13px] font-semibold transition-[transform,border-color] hover:-translate-y-[3px] hover:border-mv-crimson/45 motion-reduce:hover:translate-y-0", a.primary ? "bg-mv-crimson/16" : "bg-white/3")}>
              <a.icon className="mx-auto mb-2 size-5" aria-hidden="true" />
              {a.label}
            </Link>
          ))}
        </div>
      </Card>
      <Card className="border-mv-crimson/30 bg-[linear-gradient(150deg,#2A0A10,#0E1118)] p-[22px]" aria-label="Referral">
        <CardTitle className="text-[17px]">Invite &amp; earn</CardTitle>
        <p className="mt-2 text-[13px] leading-relaxed text-[#D9B8BC]">Earn {formatBps(data.referral.percentBps)} of a friend&apos;s first approved deposit.</p>
        <div className="mt-3.5 flex gap-2">
          <span className="min-w-0 flex-1 truncate rounded-[10px] bg-black/30 px-3 py-[11px] font-mono text-[13px]">{link.replace(/^https?:\/\//, "")}</span>
          <CopyButton value={link} label="Copy referral link" toastText="Referral link copied" className="h-auto w-11 border-0 bg-mv-crimson hover:bg-mv-crimson/90" />
        </div>
      </Card>
    </div>
  );

  return (
    <>
      {/* Mobile (MobileDash.dc.html) */}
      <div className="flex flex-col gap-5 lg:hidden">
        <section className="relative overflow-hidden rounded-[24px] border border-mv-crimson/35 bg-[linear-gradient(150deg,#3A0C15,#160A0E_60%,#0E1118)] p-5" aria-label="Balance">
          <p className="text-[13px] text-[#D9B8BC]">Total balance</p>
          <p className="mt-1.5 font-display text-[34px] font-semibold tracking-[-0.02em] tabular">{formatUsd(b.totalCents)}</p>
          {b.totalChangePct !== null ? <p className={cn("mt-1 text-xs", b.totalChangePct >= 0 ? "text-mv-pill-success" : "text-mv-pill-danger")}>{pct(b.totalChangePct)} this month</p> : null}
          {view.last30.length > 1 ? (
            <div className="mt-2">
              <PortfolioAreaChart data={view.last30} height={62} compact />
            </div>
          ) : null}
          <div className="mt-2.5 grid grid-cols-3 gap-2 text-[11px]">
            {[
              ["Available", b.withdrawableCents],
              ["Invested", b.investedCents],
              ["Earnings", b.lifetimeEarningsCents],
            ].map(([l, v]) => (
              <span key={l as string} className="rounded-xl bg-black/28 p-2.5">
                <span className="block text-[#D9B8BC]">{l}</span>
                <b className="mt-0.5 block text-[13px] tabular">{formatUsd(v as number, { whole: true })}</b>
              </span>
            ))}
          </div>
        </section>
        <nav aria-label="Quick actions" className="grid grid-cols-4 gap-2.5">
          {actions.map((a) => (
            <Link key={a.label} href={a.href} className="flex flex-col items-center gap-[7px] text-xs font-semibold text-mv-text-2">
              <span className={cn("grid size-[52px] place-items-center rounded-2xl border border-white/8", a.primary ? "bg-mv-crimson text-white" : "bg-mv-surface")}>
                <a.icon className="size-5" aria-hidden="true" />
              </span>
              {a.label}
            </Link>
          ))}
        </nav>
        <section aria-labelledby="m-active">
          <div className="flex items-center justify-between">
            <h2 id="m-active" className="font-display text-base font-semibold">
              Active plans
            </h2>
            <Link href="/dashboard/investments" className="text-xs font-semibold text-mv-rose">
              See all
            </Link>
          </div>
          {data.investments.length === 0 ? (
            <p className="mt-3 text-sm text-mv-muted">No active plans yet.</p>
          ) : (
            <div className="-mx-4 mt-3 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6">
              {data.investments.map((v) => (
                <Link key={v.id} href={`/dashboard/investments/${v.id}`} className="w-[200px] shrink-0 snap-start rounded-[18px] border border-mv-line bg-mv-surface p-4">
                  <p className="flex justify-between text-xs text-mv-dim">
                    <span>{SERVICE_META[v.service].label}</span>
                    <span style={{ color: SERVICE_META[v.service].color }} aria-hidden="true">
                      ●
                    </span>
                  </p>
                  <p className="mt-1.5 truncate font-semibold">{v.name}</p>
                  <p className="mt-2 font-mono text-[15px] tabular">{formatUsd(v.principalCents)}</p>
                  <p className="mt-1 text-xs text-mv-signal">+{formatUsd(v.paidEarningsCents)}</p>
                </Link>
              ))}
            </div>
          )}
        </section>
        <section aria-labelledby="m-recent">
          <h2 id="m-recent" className="font-display text-base font-semibold">
            Recent activity
          </h2>
          <ul className="mt-2">
            {data.recent.length === 0 ? <li className="py-3 text-sm text-mv-muted">No activity yet.</li> : null}
            {data.recent.map((r) => {
              const meta = CATEGORY_META[r.category] ?? CATEGORY_META.deposits;
              const Icon = meta.icon;
              return (
                <li key={r.id}>
                  <Link href={r.href} className="flex items-center gap-3 border-b border-white/5 py-3">
                    <span className="grid size-[38px] shrink-0 place-items-center rounded-xl" style={{ background: meta.tint }}>
                      <Icon className="size-4" style={{ color: meta.color }} aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{r.title}</span>
                      <span className="block truncate text-xs text-mv-dim">
                        {r.status} · {formatDistanceToNowStrict(r.createdAt, { addSuffix: true })}
                      </span>
                    </span>
                    <span className={cn("font-mono text-[13px] tabular", amountClass(r.amountCents, r.status))}>{formatUsd(r.amountCents, { sign: true })}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
        {portfolio}
        {allocation}
        {earnings}
      </div>

      {/* Desktop (Dash.dc.html) */}
      <div className="hidden flex-col gap-5 lg:flex">
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {kpis.map((k) => (
            <Card key={k.label} className="relative overflow-hidden p-[22px] transition-[transform,border-color] duration-300 hover:-translate-y-[3px] hover:border-mv-crimson/45 motion-reduce:hover:translate-y-0">
              <div className="flex items-center justify-between">
                <span className="text-[13px] text-mv-muted">{k.label}</span>
                <span className="grid size-[34px] place-items-center rounded-[10px]" style={{ background: `${k.color}22` }}>
                  <k.icon className="size-[17px]" style={{ color: k.color }} aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3.5 font-display text-[28px] font-semibold tracking-[-0.02em] tabular">{k.value}</p>
              <div className="mt-2 flex items-end justify-between gap-2">
                <span className={cn("text-xs", k.noteGood ? "text-mv-signal" : "text-mv-muted")}>{k.note}</span>
                <Sparkline values={k.spark} color={k.color} />
              </div>
            </Card>
          ))}
        </div>
        <div className="flex flex-col gap-5 xl:flex-row">
          {portfolio}
          {allocation}
        </div>
        <div className="flex flex-col gap-5 xl:flex-row">
          {earnings}
          {active}
        </div>
        <div className="flex flex-col gap-5 xl:flex-row">
          {recent}
          {side}
        </div>
      </div>
    </>
  );
}

export function Greeting({ firstName }: { firstName: string }) {
  const [hour] = useState(() => new Date().getHours());
  const part = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  return (
    <>
      {part}
      {firstName ? `, ${firstName}` : ""}
    </>
  );
}
