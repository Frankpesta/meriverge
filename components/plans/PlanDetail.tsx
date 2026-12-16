"use client";

import { useQuery } from "convex/react";
import { format } from "date-fns";
import { Info, Layers } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Card, CardTitle, EmptyState, SkeletonBlock } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { formatUsd } from "@/lib/format";
import { computeSchedule, payoutTimes } from "@/lib/schedule";
import { PAYOUT_LABEL, PER, rangeText, rateText, SERVICE_META, termText, type PlanView } from "./format";
import { InvestPanel } from "./InvestPanel";

// docs/05 §4: hero, terms grid, description, payout schedule explainer on an example amount, risk note, invest panel.
export function PlanDetail({ idOrSlug }: { idOrSlug: string }) {
  const data = useQuery(api.plans.get, { idOrSlug });
  const [startAt] = useState(() => Date.now());
  const example = useMemo(() => {
    if (!data) return null;
    const p = data.plan;
    const amount = Math.min(Math.max(1_000_00, p.minCents), p.maxCents);
    try {
      const s = computeSchedule(p, amount, startAt);
      return { amount, s, times: payoutTimes(p, s) };
    } catch {
      return null;
    }
  }, [data, startAt]);

  if (data === undefined) return <SkeletonBlock className="h-[640px]" />;
  if (data === null) {
    return (
      <Card>
        <EmptyState icon={Layers} title="This plan isn't available" body="It may have been retired or hidden." action={<Button asChild variant="secondary"><Link href="/dashboard/plans">See all plans</Link></Button>} />
      </Card>
    );
  }
  const p = data.plan as PlanView;
  const meta = SERVICE_META[p.service];
  const shown = example ? example.times.slice(0, 6) : [];

  return (
    <div className="flex flex-col items-start gap-6 lg:flex-row">
      <div className="flex w-full min-w-0 flex-col gap-5 lg:flex-1">
        <Card className="relative overflow-hidden p-6 sm:p-8">
          <span className="absolute inset-x-0 top-0 h-[3px]" style={{ background: meta.color }} aria-hidden="true" />
          <p className="text-xs font-bold uppercase tracking-[0.16em]" style={{ color: meta.color }}>
            {meta.label} · {p.tier}
          </p>
          <h2 className="mt-2 font-display text-[28px] font-semibold tracking-[-0.03em] sm:text-[34px]">{p.name}</h2>
          <p className="mt-4 flex items-baseline gap-2">
            <span className="font-display text-[52px] font-bold leading-none tracking-[-0.04em]">{rateText(p.rateBps)}</span>
            <span className="text-mv-muted">{PER[p.ratePeriod]}</span>
          </p>
          {p.description ? <p className="mt-4 max-w-2xl leading-relaxed text-mv-text-3">{p.description}</p> : null}
          <dl className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              ["Term", termText(p.termValue, p.termUnit)],
              ["Amount", rangeText(p.minCents, p.maxCents)],
              ["Payouts", PAYOUT_LABEL[p.payoutFrequency]],
              ["Auto-reinvest", p.allowAutoReinvest ? "Available" : "Not available"],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-white/3 p-3.5">
                <dt className="text-[11px] uppercase tracking-[0.12em] text-mv-dim">{k}</dt>
                <dd className="mt-1.5 text-sm font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        </Card>

        {example ? (
          <Card className="p-6">
            <CardTitle>How {formatUsd(example.amount, { whole: true })} would pay out</CardTitle>
            <p className="mt-1 text-sm text-mv-muted">
              {example.s.payoutsTotal} payout{example.s.payoutsTotal === 1 ? "" : "s"} totalling <b className="text-mv-signal">{formatUsd(example.s.totalEarningsCents)}</b>, with your principal returned on{" "}
              {format(example.s.endAt, "d MMM yyyy")}.
            </p>
            <ol className="mt-5 flex flex-col">
              {shown.map((at, i) => (
                <li key={at} className="flex items-center justify-between gap-3 border-t border-white/5 py-2.5 text-sm first:border-t-0">
                  <span className="text-mv-muted">
                    Payout {i + 1} · {format(at, "d MMM yyyy")}
                  </span>
                  <span className="font-mono tabular text-mv-signal">+{formatUsd(i + 1 === example.s.payoutsTotal ? example.s.lastPayoutCents : example.s.perPayoutCents)}</span>
                </li>
              ))}
              {example.times.length > shown.length ? (
                <li className="border-t border-white/5 py-2.5 text-sm text-mv-dim">…and {example.times.length - shown.length} more until maturity</li>
              ) : null}
            </ol>
          </Card>
        ) : null}

        <Card className="flex gap-3 border-mv-gold/30 bg-mv-gold/5 p-5 text-[13px] leading-relaxed text-mv-pill-pending">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>
            Investing involves risk. Your principal is locked until maturity and can&apos;t be withdrawn early. Rates are fixed for this plan version
            when you invest.{" "}
            <Link href="/legal/risk" className="font-semibold underline">
              Read the risk disclosure
            </Link>
            .
          </p>
        </Card>
      </div>
      <div className="w-full lg:sticky lg:top-6 lg:w-[360px] lg:shrink-0">
        <InvestPanel plan={p} withdrawableCents={data.withdrawableCents} />
      </div>
    </div>
  );
}
