"use client";

import { useQuery } from "convex/react";
import { formatDistanceToNowStrict } from "date-fns";
import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AllocationDonut } from "@/components/charts/AllocationDonut";
import { MoneyInOutBars } from "@/components/charts/MoneyInOutBars";
import { SignupsLine } from "@/components/charts/SignupsLine";
import { Card, CardTitle, EmptyState, SkeletonBlock } from "@/components/dashboard/primitives";
import { api } from "@/convex/_generated/api";
import { useMinuteNow } from "@/hooks/useMinuteNow";
import { formatUsd, formatUsdCompact } from "@/lib/format";
import { cn } from "@/lib/utils";

// docs/06 §1 + AdminOverview.dc.html.
const RANGES = [14, 30, 90] as const;
const DOT = { kyc: "#E8B86B", deposit: "#3DDC97", withdrawal: "#FF4D5E", ticket: "#7AA2FF" } as const;
const ago = (t: number) => formatDistanceToNowStrict(t).replace(/ (\w)\w*$/, "$1").replace(" ", "");

export function AdminOverview() {
  const now = useMinuteNow();
  const [rangeDays, setRange] = useState<(typeof RANGES)[number]>(14);
  const o = useQuery(api.admin.dashboard.overview, { now, rangeDays });

  if (o === undefined) {
    return (
      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <SkeletonBlock key={i} className="h-[128px]" />
          ))}
        </div>
        <SkeletonBlock className="h-[340px]" />
      </div>
    );
  }
  const q = o.queues;
  const k = o.kpis;
  const queues = [
    { l: "Pending KYC", v: q.kyc.count, n: q.kyc.oldestAt ? `Oldest: ${formatDistanceToNowStrict(q.kyc.oldestAt)} ago` : "Nothing waiting", h: "/admin/kyc", c: "#E8B86B" },
    { l: "Pending deposits", v: q.deposits.count, n: `${formatUsd(q.deposits.totalCents, { whole: true })} awaiting confirmation`, h: "/admin/payments", c: "#3DDC97" },
    { l: "Pending withdrawals", v: q.withdrawals.count, n: `${formatUsd(q.withdrawals.totalCents, { whole: true })} to send`, h: "/admin/payments", c: "#FF4D5E" },
    { l: "Open tickets", v: q.tickets.count, n: q.tickets.waitingOver2h ? `${q.tickets.waitingOver2h} waiting over 2 hours` : "None waiting long", h: "/admin/support", c: "#7AA2FF" },
  ];
  const kpis = [
    { l: "Total users", v: k.users.toLocaleString("en-US"), n: `▲ ${k.usersThisWeek} this week`, good: k.usersThisWeek > 0 },
    { l: "Total deposited", v: formatUsdCompact(k.depositedCents), n: `▲ ${formatUsdCompact(k.depositedThisMonthCents)} this month`, good: k.depositedThisMonthCents > 0 },
    { l: "Total withdrawn", v: formatUsdCompact(k.withdrawnCents), n: `${formatUsdCompact(k.withdrawnThisMonthCents)} this month`, good: false },
    { l: "Earnings credited", v: formatUsdCompact(k.earningsCents), n: `${formatUsdCompact(k.earningsThisMonthCents)} this month`, good: false },
    { l: "Assets under management", v: formatUsdCompact(k.aumCents), n: "Active principal", good: false },
  ];
  const rangeTabs = (
    <div role="tablist" aria-label="Chart range" className="flex gap-1 rounded-xl bg-white/4 p-1">
      {RANGES.map((r) => (
        <button key={r} type="button" role="tab" aria-selected={rangeDays === r} onClick={() => setRange(r)} className={cn("min-h-8 rounded-[9px] px-3 text-[13px] font-semibold", rangeDays === r ? "bg-mv-crimson text-white" : "text-mv-muted hover:text-mv-text")}>
          {r}d
        </button>
      ))}
    </div>
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {queues.map((x) => (
          <Link
            key={x.l}
            href={x.h}
            className="block rounded-[20px] border p-5 transition-[transform,border-color] duration-300 hover:-translate-y-[3px] hover:border-mv-crimson/45 motion-reduce:hover:translate-y-0"
            style={{ borderColor: `${x.c}55`, background: `linear-gradient(150deg, ${x.c}14, #0E1118 70%)` }}
          >
            <span className="flex items-center justify-between">
              <span className="text-[13px] text-mv-text-2">{x.l}</span>
              <span className="text-xs font-semibold" style={{ color: x.c }}>
                Review →
              </span>
            </span>
            <span className="mt-2.5 block font-display text-[34px] font-semibold tabular">{x.v}</span>
            <span className="mt-1 block text-xs text-mv-dim">{x.n}</span>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-5">
        {kpis.map((x) => (
          <Card key={x.l} className="p-5">
            <p className="text-[13px] text-mv-muted">{x.l}</p>
            <p className="mt-2 font-display text-2xl font-semibold tabular">{x.v}</p>
            <p className={cn("mt-1 text-xs", x.good ? "text-mv-signal" : "text-mv-muted")}>{x.n}</p>
          </Card>
        ))}
      </div>
      {k.capped ? <p className="text-xs text-mv-pill-pending">Totals include the first 20,000 entries since the last hourly recalculation; they will settle at the next run.</p> : null}

      <div className="flex flex-col gap-5 xl:flex-row">
        <Card className="min-w-0 p-5 sm:p-6 xl:flex-[2_1_560px]" aria-label="Deposits versus withdrawals">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="text-[17px]">Money in vs money out</CardTitle>
              <p className="mt-1 text-[13px] text-mv-muted">Approved deposits and completed withdrawals · last {rangeDays} days</p>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <span className="flex items-center gap-4 text-xs text-mv-muted">
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-[3px] bg-mv-signal" aria-hidden="true" />
                  Deposits
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-[3px] bg-mv-ember" aria-hidden="true" />
                  Withdrawals
                </span>
              </span>
              {rangeTabs}
            </div>
          </div>
          <div className="mt-4">
            <MoneyInOutBars data={o.series} />
          </div>
        </Card>
        <Card className="min-w-0 p-5 sm:p-6 xl:flex-[1_1_300px]" aria-label="Invested by service">
          <CardTitle className="text-[17px]">Invested by service</CardTitle>
          <div className="mt-4">
            <AllocationDonut data={o.investedByService} centerLabel="Under management" size={190} />
          </div>
        </Card>
      </div>

      <div className="flex flex-col gap-5 xl:flex-row">
        <Card className="min-w-0 p-5 sm:p-6 xl:flex-1" aria-label="Sign-ups and verifications">
          <div className="flex justify-between gap-3">
            <CardTitle className="text-[17px]">Sign-ups &amp; verifications</CardTitle>
            <span className="text-xs text-mv-dim">Last {rangeDays} days</span>
          </div>
          <div className="mt-3.5">
            <SignupsLine data={o.series} />
          </div>
          <div className="mt-2 flex gap-4 text-xs text-mv-muted">
            <span className="flex items-center gap-1.5">
              <span className="h-[3px] w-2.5 bg-mv-blue" aria-hidden="true" />
              Sign-ups
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-[3px] w-2.5 bg-mv-gold" aria-hidden="true" />
              KYC approved
            </span>
          </div>
        </Card>
        <Card className="min-w-0 pb-1.5 pt-[22px] xl:flex-1" aria-label="Waiting for action">
          <CardTitle className="px-[22px] text-[17px]">Waiting for action</CardTitle>
          {o.waiting.length === 0 ? (
            <EmptyState icon={CheckCircle2} title="All clear" body="Nothing is waiting on you right now." />
          ) : (
            <ul className="mt-1.5">
              {o.waiting.map((w) => (
                <li key={w.href}>
                  <Link href={w.href} className="flex items-center gap-3 border-t border-white/5 px-[22px] py-[13px] hover:bg-white/2.5">
                    <span className="size-2 shrink-0 rounded-full" style={{ background: DOT[w.kind] }} aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{w.title}</span>
                      <span className="mt-0.5 block truncate text-xs text-mv-dim">{w.subtitle}</span>
                    </span>
                    <span className="font-mono text-[13px] tabular">{w.amountCents === null ? "—" : formatUsd(w.amountCents, { whole: true })}</span>
                    <span className="w-14 text-right text-xs text-mv-dim">{ago(w.at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
