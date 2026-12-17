"use client";

import { useMutation } from "convex/react";
import { format } from "date-fns";
import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { FieldError } from "@/components/forms/fields";
import { MoneyInput } from "@/components/forms/MoneyInput";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { errorInfo } from "@/lib/errors";
import { formatUsd } from "@/lib/format";
import { computeSchedule } from "@/lib/schedule";
import { cn } from "@/lib/utils";
import { PAYOUT_LABEL, PER, rangeText, rateText, termText, type PlanView } from "./format";

// docs/05 §3 invest panel. Numbers come from lib/schedule.ts — the exact function the server uses.
export function InvestPanel({ plan, withdrawableCents, className }: { plan: PlanView | null; withdrawableCents: number; className?: string }) {
  const create = useMutation(api.investments.create);
  // Unique per instance: the plans page renders a desktop panel and a mobile-sheet panel for the same plan.
  const uid = useId();
  const [amount, setAmount] = useState<number | null>(null);
  const [auto, setAuto] = useState(true);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [done, setDone] = useState<{ id: Id<"investments">; ref: string } | null>(null);

  const [startAt] = useState(() => Date.now());
  const calc = useMemo(() => {
    if (!plan || amount === null || amount <= 0) return null;
    try {
      return computeSchedule(plan, amount, startAt);
    } catch {
      return null;
    }
  }, [plan, amount, startAt]);

  if (!plan) {
    return (
      <aside className={cn("rounded-[22px] border border-mv-crimson/35 bg-[linear-gradient(170deg,#161A25,#0E1118)] p-[26px]", className)} aria-label="Invest">
        <p className="eyebrow text-mv-rose">Invest in</p>
        <p className="mt-1.5 font-display text-[22px] font-semibold">Select a plan</p>
        <p className="mt-2 text-sm text-mv-muted">Choose a plan to see your earnings, payouts and maturity date.</p>
      </aside>
    );
  }

  if (done) {
    return (
      <aside className={cn("rounded-[22px] border border-mv-signal/35 bg-[linear-gradient(170deg,#0F1A16,#0E1118)] p-[26px] text-center", className)} aria-label="Investment confirmed">
        <CheckCircle2 className="mx-auto size-14 text-mv-signal" strokeWidth={1.4} aria-hidden="true" />
        <p className="mt-4 font-display text-xl font-semibold">You&apos;re invested</p>
        <p className="mt-1.5 text-sm text-mv-muted">
          {plan.name} · <span className="font-mono">{done.ref}</span>
        </p>
        <Button asChild className="mt-5 w-full">
          <Link href={`/dashboard/investments/${done.id}`}>View investment</Link>
        </Button>
        <Button variant="ghost" className="mt-2 w-full" onClick={() => { setDone(null); setAmount(null); }}>
          Invest again
        </Button>
      </aside>
    );
  }

  const max = Math.min(plan.maxCents, withdrawableCents);
  const insufficient = withdrawableCents < plan.minCents;
  const problem =
    amount === null ? null : amount < plan.minCents ? `The minimum is ${formatUsd(plan.minCents)}.` : amount > plan.maxCents ? `The maximum is ${formatUsd(plan.maxCents)}.` : amount > withdrawableCents ? "That's more than your withdrawable balance." : null;

  async function invest() {
    setBusy(true);
    try {
      const res = await create({ planId: plan!.id as Id<"plans">, amountCents: amount!, autoReinvest: plan!.allowAutoReinvest && auto });
      setDone({ id: res.investmentId, ref: res.ref });
      setConfirm(false);
    } catch (err) {
      setError(errorInfo(err).message);
      setConfirm(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside className={cn("rounded-[22px] border border-mv-crimson/35 bg-[linear-gradient(170deg,#161A25,#0E1118)] p-5 sm:p-[26px]", className)} aria-label="Invest">
      <p className="eyebrow text-mv-rose">Invest in</p>
      <p className="mt-1.5 font-display text-[22px] font-semibold">{plan.name}</p>
      <p className="mt-1 text-[13px] text-mv-muted">
        {rateText(plan.rateBps)} {PER[plan.ratePeriod]} · {termText(plan.termValue, plan.termUnit)} · {PAYOUT_LABEL[plan.payoutFrequency]}
      </p>

      <label htmlFor={`amt-${uid}`} className="mt-[22px] block text-xs uppercase tracking-[0.12em] text-mv-muted">
        Amount (USD)
      </label>
      <div className="mt-2">
        <MoneyInput id={`amt-${uid}`} valueCents={amount} onChangeCents={(c) => { setAmount(c); setError(undefined); }} invalid={!!problem} className="text-xl" />
      </div>
      <div className="mt-2 flex justify-between gap-2 text-xs text-mv-dim">
        <span>Available: {formatUsd(withdrawableCents)}</span>
        <span>{rangeText(plan.minCents, plan.maxCents)}</span>
      </div>
      <div className="mt-3 grid grid-cols-4 gap-1.5">
        {[25, 50, 75, 100].map((pct) => (
          <button
            key={pct}
            type="button"
            disabled={max <= 0}
            onClick={() => setAmount(Math.max(0, Math.floor((max * pct) / 100)))}
            className="min-h-9 rounded-[9px] bg-white/5 text-xs font-semibold text-mv-text-2 hover:bg-white/10 disabled:opacity-40"
          >
            {pct === 100 ? "Max" : `${pct}%`}
          </button>
        ))}
      </div>
      <FieldError id={`amt-err-${uid}`} message={problem ?? error} />

      <dl className="mt-[22px] flex flex-col gap-3 rounded-2xl bg-black/25 p-[18px] text-sm" aria-live="polite">
        <div className="flex justify-between gap-3">
          <dt className="text-mv-muted">Earnings per payout</dt>
          <dd className="font-mono tabular">{calc ? formatUsd(calc.perPayoutCents) : "—"}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-mv-muted">Number of payouts</dt>
          <dd className="font-mono tabular">{calc ? calc.payoutsTotal : "—"}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-mv-muted">Total earnings at maturity</dt>
          <dd className="font-mono tabular text-mv-signal">{calc ? `+${formatUsd(calc.totalEarningsCents)}` : "—"}</dd>
        </div>
        <div className="flex justify-between gap-3 border-t border-white/8 pt-3">
          <dt className="text-mv-muted">Matures on</dt>
          <dd className="font-semibold">{calc ? format(calc.endAt, "d MMM yyyy") : "—"}</dd>
        </div>
      </dl>

      {plan.allowAutoReinvest ? (
        <label className="mt-[18px] flex cursor-pointer items-center justify-between gap-3 rounded-[14px] border border-white/10 px-4 py-3.5">
          <span>
            <span className="block text-sm font-semibold">Auto-reinvest at maturity</span>
            <span className="mt-0.5 block text-xs text-mv-dim">Roll principal into the same plan</span>
          </span>
          <Switch checked={auto} onCheckedChange={setAuto} aria-label="Auto-reinvest at maturity" />
        </label>
      ) : null}

      {insufficient ? (
        <Button asChild size="lg" className="mt-[18px] w-full">
          <Link href="/dashboard/deposit">Deposit to invest</Link>
        </Button>
      ) : (
        <Button size="lg" className="mt-[18px] w-full" disabled={amount === null || !!problem || !calc} onClick={() => setConfirm(true)}>
          Confirm investment
        </Button>
      )}
      <p className="mt-3 text-center text-xs leading-normal text-mv-dim">
        Principal is locked until maturity. Earnings can be withdrawn as they&apos;re credited.{" "}
        <Link href="/legal/terms" className="text-mv-rose hover:underline">
          Plan terms
        </Link>
      </p>

      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title={`Invest ${formatUsd(amount ?? 0)} in ${plan.name}?`} confirmLabel="Confirm investment" loading={busy} onConfirm={() => void invest()}>
        {calc ? (
          <ul className="flex flex-col gap-1.5">
            <li>
              Rate: <b className="text-mv-text">{rateText(plan.rateBps)} {PER[plan.ratePeriod]}</b> for {termText(plan.termValue, plan.termUnit)}
            </li>
            <li>
              {calc.payoutsTotal} payout{calc.payoutsTotal === 1 ? "" : "s"} ({PAYOUT_LABEL[plan.payoutFrequency].toLowerCase()}) totalling{" "}
              <b className="text-mv-signal">{formatUsd(calc.totalEarningsCents)}</b>
            </li>
            <li>
              Principal locked until <b className="text-mv-text">{format(calc.endAt, "d MMM yyyy")}</b>, then {plan.allowAutoReinvest && auto ? "auto-reinvested" : "returned to your available balance"}
            </li>
            <li className="text-mv-dim">Funds come from your available balance first, then earnings.</li>
          </ul>
        ) : null}
      </ConfirmDialog>
    </aside>
  );
}
