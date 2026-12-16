"use client";

import { useMutation, useQuery } from "convex/react";
import { format } from "date-fns";
import { CircleSlash } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { CumulativeEarningsChart } from "@/components/charts/CumulativeEarningsChart";
import { AmountText, RefCode } from "@/components/data/display";
import { Card, CardTitle, EmptyState, SkeletonBlock, StatusPill } from "@/components/dashboard/primitives";
import { PAYOUT_LABEL, PER, rateText, SERVICE_META, termText } from "@/components/plans/format";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { toastError } from "@/lib/errors";
import { formatUsd } from "@/lib/format";
import { INV_STATUS } from "./InvestmentsPage";

const DAY = 86_400_000;

// docs/05 §6.
export function InvestmentDetail({ investmentId }: { investmentId: Id<"investments"> }) {
  const data = useQuery(api.investments.get, { investmentId });
  const setAuto = useMutation(api.investments.setAutoReinvest);
  const [now] = useState(() => Date.now());
  const [showAll, setShowAll] = useState(false);

  if (data === undefined) return <SkeletonBlock className="h-[720px]" />;
  if (data === null) {
    return (
      <Card>
        <EmptyState icon={CircleSlash} title="Investment not found" action={<Button asChild variant="secondary"><Link href="/dashboard/investments">Your investments</Link></Button>} />
      </Card>
    );
  }
  const inv = data.investment;
  const meta = SERVICE_META[inv.terms.service];
  const locked = now >= inv.endAt - DAY;
  const rows = showAll ? data.schedule : data.schedule.slice(0, 12);

  return (
    <div className="flex max-w-[1200px] flex-col gap-5">
      <Card className="p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-2xl font-semibold tracking-[-0.02em]">{inv.terms.name}</h2>
              <span className="rounded-full px-2.5 py-1 text-xs font-semibold" style={{ background: `${meta.color}22`, color: meta.color }}>
                {meta.label}
              </span>
              <StatusPill tone={INV_STATUS[inv.status].tone}>{INV_STATUS[inv.status].label}</StatusPill>
            </div>
            <p className="mt-1.5 text-sm text-mv-muted">
              <RefCode value={inv.ref} /> · Started {format(inv.startAt, "d MMM yyyy")} · {inv.status === "active" ? "Matures" : "Matured"} {format(inv.endAt, "d MMM yyyy")}
            </p>
            {data.relatedRefs.from && inv.reinvestedFromId ? (
              <Link href={`/dashboard/investments/${inv.reinvestedFromId}`} className="mt-1 inline-block text-[13px] text-mv-rose hover:underline">
                Continued from {data.relatedRefs.from}
              </Link>
            ) : null}
            {data.relatedRefs.into && inv.reinvestedIntoId ? (
              <Link href={`/dashboard/investments/${inv.reinvestedIntoId}`} className="mt-1 inline-block text-[13px] text-mv-rose hover:underline">
                Continued in {data.relatedRefs.into}
              </Link>
            ) : null}
          </div>
        </div>
        <dl className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-5">
          {[
            ["Principal", formatUsd(inv.principalCents)],
            ["Rate", `${rateText(inv.terms.rateBps)} ${PER[inv.terms.ratePeriod]}`],
            ["Earned so far", formatUsd(inv.paidEarningsCents)],
            ["Expected total", formatUsd(inv.expectedTotalEarningsCents)],
            ["Payouts made", `${inv.payoutsMade}/${inv.payoutsTotal}`],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl bg-white/3 p-3.5">
              <dt className="text-[11px] uppercase tracking-[0.12em] text-mv-dim">{k}</dt>
              <dd className="mt-1.5 font-mono text-[15px] tabular">{v}</dd>
            </div>
          ))}
        </dl>
        {inv.status === "cancelled" && inv.cancelledReason ? (
          <p className="mt-4 rounded-xl border border-white/8 bg-white/3 px-4 py-3 text-sm text-mv-text-2">This investment was cancelled by our team. Your principal was returned to your available balance.</p>
        ) : null}
      </Card>

      <div className="flex flex-col items-start gap-5 lg:flex-row">
        <div className="flex w-full min-w-0 flex-col gap-5 lg:flex-[2_1_560px]">
          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>Cumulative earnings</CardTitle>
              <span className="flex gap-4 text-xs text-mv-muted">
                <span className="flex items-center gap-1.5">
                  <span className="h-0.5 w-4 bg-mv-signal" /> Paid
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-0 w-4 border-t border-dashed border-mv-gold" /> Projected
                </span>
              </span>
            </div>
            <div className="mt-4">
              <CumulativeEarningsChart schedule={data.schedule} startAt={inv.startAt} />
            </div>
          </Card>
          <Card className="py-2">
            <CardTitle className="px-5 pt-3">Payout schedule</CardTitle>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[420px] border-collapse text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-[0.12em] text-mv-dim">
                    <th className="px-5 py-2.5 font-medium">#</th>
                    <th className="px-2.5 py-2.5 font-medium">Scheduled</th>
                    <th className="px-2.5 py-2.5 text-right font-medium">Amount</th>
                    <th className="px-5 py-2.5 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((p) => (
                    <tr key={p.index} className="border-t border-white/5">
                      <td className="px-5 py-2.5 font-mono text-mv-dim">{p.index}</td>
                      <td className="px-2.5 py-2.5">{format(p.at, "d MMM yyyy")}</td>
                      <td className="px-2.5 py-2.5 text-right font-mono tabular">{formatUsd(p.cents)}</td>
                      <td className="px-5 py-2.5">
                        {p.paidAt ? (
                          <StatusPill tone="success">Paid {format(p.paidAt, "d MMM")}</StatusPill>
                        ) : inv.status === "active" ? (
                          <StatusPill tone="neutral">Upcoming</StatusPill>
                        ) : (
                          <StatusPill tone="neutral">Not paid</StatusPill>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data.schedule.length > 12 ? (
              <div className="px-5 py-3">
                <Button variant="ghost" size="sm" onClick={() => setShowAll(!showAll)}>
                  {showAll ? "Show fewer" : `Show all ${data.schedule.length} payouts`}
                </Button>
              </div>
            ) : null}
          </Card>
        </div>

        <div className="flex w-full min-w-0 flex-col gap-5 lg:flex-[1_1_300px]">
          {inv.status === "active" && inv.allowAutoReinvest ? (
            <Card className="p-5">
              <label className="flex cursor-pointer items-center justify-between gap-3">
                <span>
                  <span className="block font-semibold">Auto-reinvest at maturity</span>
                  <span className="mt-0.5 block text-xs text-mv-dim">
                    {locked ? "Locked in the last 24 hours before maturity." : "Roll principal into the latest version of this plan."}
                  </span>
                </span>
                <Switch
                  checked={inv.autoReinvest}
                  disabled={locked}
                  aria-label="Auto-reinvest at maturity"
                  onCheckedChange={(c) => void setAuto({ investmentId, autoReinvest: c }).then(() => toast.success(c ? "Auto-reinvest on" : "Auto-reinvest off"), toastError)}
                />
              </label>
            </Card>
          ) : null}
          <Card className="p-5">
            <CardTitle className="text-base">Your terms</CardTitle>
            <p className="mt-1 text-xs text-mv-dim">These are the terms you invested on. Later plan changes don&apos;t affect them.</p>
            <dl className="mt-3 flex flex-col divide-y divide-white/5 text-sm">
              {[
                ["Plan", `${inv.terms.name} · ${inv.terms.tier}`],
                ["Rate", `${rateText(inv.terms.rateBps)} ${PER[inv.terms.ratePeriod]}`],
                ["Term", termText(inv.terms.termValue, inv.terms.termUnit)],
                ["Payouts", PAYOUT_LABEL[inv.terms.payoutFrequency]],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 py-2.5">
                  <dt className="text-mv-muted">{k}</dt>
                  <dd className="text-right">{v}</dd>
                </div>
              ))}
            </dl>
            <Link href="/legal/terms" className="mt-3 inline-block text-[13px] text-mv-rose hover:underline">
              Plan terms
            </Link>
          </Card>
          <Card className="p-5">
            <CardTitle className="text-base">Related transactions</CardTitle>
            <ul className="mt-2 divide-y divide-white/5">
              {data.ledger.slice(0, 8).map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate">{e.description}</span>
                    <span className="text-xs text-mv-dim">
                      <span className="font-mono">{e.ref}</span> · {format(e.createdAt, "d MMM yyyy")}
                    </span>
                  </span>
                  <AmountText cents={e.dEarnings || e.dAvailable || -e.dInvested} sign />
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
