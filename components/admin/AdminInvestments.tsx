"use client";

import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { format } from "date-fns";
import { ArrowLeft, PieChart } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { AmountText, RefCode } from "@/components/data/display";
import { Card, CardTitle, EmptyState, SkeletonBlock, StatusPill } from "@/components/dashboard/primitives";
import { FieldError } from "@/components/forms/fields";
import { INV_STATUS } from "@/components/investments/InvestmentsPage";
import { PAYOUT_LABEL, PER, rateText, SERVICE_META, SERVICES, termText } from "@/components/plans/format";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { Service } from "@/convex/lib/validators";
import { useMinuteNow } from "@/hooks/useMinuteNow";
import { errorInfo } from "@/lib/errors";
import { formatUsd } from "@/lib/format";
import { ConfirmDialog } from "./ConfirmDialog";

// docs/06 §8–9.
type Status = "active" | "matured" | "reinvested" | "cancelled";

export function AdminInvestmentsPage() {
  const now = useMinuteNow();
  const summary = useQuery(api.admin.investments.summary, { now });
  const [status, setStatus] = useState<Status>("active");
  const [service, setService] = useState<Service | "">("");
  const [within, setWithin] = useState<"" | "7" | "30">("");
  const { results, status: pageStatus, loadMore } = usePaginatedQuery(
    api.admin.investments.list,
    { status, service: service || undefined, maturingWithinDays: within ? Number(within) : undefined, now },
    { initialNumItems: 25 },
  );
  const sel = "min-h-10 rounded-[10px] border border-white/12 bg-mv-ink-2 px-3 text-sm";

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        {[
          ["Assets under management", summary ? formatUsd(summary.aumCents) : "—", summary ? `${summary.activeCount} active investments` : ""],
          ["Payouts due next 7 days", summary ? formatUsd(summary.payoutsNext7Cents) : "—", "Earnings to be credited"],
          ["Maturities next 30 days", summary ? formatUsd(summary.maturitiesNext30Cents) : "—", summary ? `${summary.maturitiesNext30} investments` : ""],
        ].map(([k, v, s]) => (
          <Card key={k} className="p-5">
            <p className="text-[13px] text-mv-muted">{k}</p>
            <p className="mt-2 font-display text-2xl font-semibold tabular">{v}</p>
            <p className="mt-1 text-xs text-mv-dim">{s}</p>
          </Card>
        ))}
      </div>
      <Card className="py-2">
        <div className="flex flex-wrap gap-2 px-5 pb-2 pt-3">
          <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as Status)} className={sel}>
            <option value="active">Active</option>
            <option value="matured">Matured</option>
            <option value="reinvested">Reinvested</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <select aria-label="Service" value={service} onChange={(e) => setService(e.target.value as Service | "")} className={sel}>
            <option value="">All services</option>
            {SERVICES.map((s) => (
              <option key={s} value={s}>
                {SERVICE_META[s].label}
              </option>
            ))}
          </select>
          <select aria-label="Maturing within" value={within} onChange={(e) => setWithin(e.target.value as typeof within)} className={sel}>
            <option value="">Any maturity</option>
            <option value="7">Maturing within 7 days</option>
            <option value="30">Maturing within 30 days</option>
          </select>
        </div>
        {pageStatus === "LoadingFirstPage" ? (
          <SkeletonBlock className="mx-5 my-3 h-40" />
        ) : results.length === 0 ? (
          <EmptyState icon={PieChart} title="No investments match" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-[0.12em] text-mv-dim">
                  <th className="px-5 py-3 font-medium">Ref</th>
                  <th className="px-2.5 py-3 font-medium">User</th>
                  <th className="px-2.5 py-3 font-medium">Plan</th>
                  <th className="px-2.5 py-3 text-right font-medium">Principal</th>
                  <th className="px-2.5 py-3 font-medium">Rate</th>
                  <th className="px-2.5 py-3 text-right font-medium">Earned / expected</th>
                  <th className="px-2.5 py-3 font-medium">Next payout</th>
                  <th className="px-2.5 py-3 font-medium">Maturity</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {results.map((i) => (
                  <tr key={i.id} className="border-t border-white/5 hover:bg-white/3">
                    <td className="px-5 py-3">
                      <Link href={`/admin/investments/${i.id}`} className="font-mono hover:underline">
                        {i.ref}
                      </Link>
                    </td>
                    <td className="px-2.5 py-3">
                      {i.user.name}
                      <span className="block font-mono text-xs text-mv-dim">{i.user.publicRef}</span>
                    </td>
                    <td className="px-2.5 py-3">{i.terms.name}</td>
                    <td className="px-2.5 py-3 text-right font-mono tabular">{formatUsd(i.principalCents)}</td>
                    <td className="px-2.5 py-3 text-mv-text-2">
                      {rateText(i.terms.rateBps)} {PER[i.terms.ratePeriod].replace("per ", "/ ")}
                    </td>
                    <td className="px-2.5 py-3 text-right font-mono tabular">
                      {formatUsd(i.paidEarningsCents)} <span className="text-mv-dim">/ {formatUsd(i.expectedTotalEarningsCents)}</span>
                    </td>
                    <td className="px-2.5 py-3 text-mv-text-2">{i.nextPayoutAt ? format(i.nextPayoutAt, "d MMM") : "—"}</td>
                    <td className="px-2.5 py-3 text-mv-text-2">
                      {format(i.endAt, "d MMM yyyy")}
                      {i.autoReinvest && i.status === "active" ? <span className="block text-[11px] text-mv-blue">Auto-reinvest</span> : null}
                    </td>
                    <td className="px-5 py-3">
                      <StatusPill tone={INV_STATUS[i.status].tone}>{INV_STATUS[i.status].label}</StatusPill>
                    </td>
                  </tr>
                ))}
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
    </div>
  );
}

export function AdminInvestmentDetail({ investmentId }: { investmentId: Id<"investments"> }) {
  const now = useMinuteNow();
  const data = useQuery(api.admin.investments.get, { investmentId, now });
  const cancel = useMutation(api.admin.investments.cancel);
  const runPayout = useMutation(api.admin.investments.runDuePayout);
  const [reason, setReason] = useState("");
  const [dialog, setDialog] = useState<"cancel" | "payout" | null>(null);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  if (data === undefined) return <SkeletonBlock className="h-[640px]" />;
  if (data === null) return <Card className="p-8 text-mv-muted">Investment not found.</Card>;
  const inv = data.investment;

  async function act(kind: "cancel" | "payout") {
    setBusy(true);
    try {
      if (kind === "cancel") {
        await cancel({ investmentId, reason });
        toast.success(`${inv.ref} cancelled — principal returned`);
      } else {
        const res = await runPayout({ investmentId });
        toast.success(res.paid ? "Due payout credited" : "Nothing was due");
      }
      setDialog(null);
    } catch (err) {
      toast.error(errorInfo(err).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <Link href="/admin/investments" className="inline-flex items-center gap-1.5 self-start text-sm text-mv-muted hover:text-mv-text">
        <ArrowLeft className="size-4" aria-hidden="true" /> Investments
      </Link>
      <Card className="p-6">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-2xl font-semibold">{inv.terms.name}</h2>
          <StatusPill tone={INV_STATUS[inv.status].tone}>{INV_STATUS[inv.status].label}</StatusPill>
        </div>
        <p className="mt-1 text-sm text-mv-muted">
          <RefCode value={inv.ref} /> · {inv.user.name} · <span className="font-mono">{inv.user.publicRef}</span> · {inv.user.email}
        </p>
        <dl className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-6">
          {[
            ["Principal", formatUsd(inv.principalCents)],
            ["Rate", `${rateText(inv.terms.rateBps)} ${PER[inv.terms.ratePeriod]}`],
            ["Term", termText(inv.terms.termValue, inv.terms.termUnit)],
            ["Payouts", `${inv.payoutsMade}/${inv.payoutsTotal} · ${PAYOUT_LABEL[inv.terms.payoutFrequency]}`],
            ["Earned / expected", `${formatUsd(inv.paidEarningsCents)} / ${formatUsd(inv.expectedTotalEarningsCents)}`],
            ["Maturity", format(inv.endAt, "d MMM yyyy")],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl bg-white/3 p-3">
              <dt className="text-[11px] uppercase tracking-[0.12em] text-mv-dim">{k}</dt>
              <dd className="mt-1 text-sm">{v}</dd>
            </div>
          ))}
        </dl>
        {inv.cancelledReason ? <p className="mt-4 text-sm text-mv-text-2">Cancellation reason (internal): {inv.cancelledReason}</p> : null}
      </Card>

      <div className="flex flex-col items-start gap-5 lg:flex-row">
        <Card className="w-full min-w-0 py-2 lg:flex-[2_1_520px]">
          <CardTitle className="px-5 pt-3">Payout schedule</CardTitle>
          <div className="mt-2 max-h-[480px] overflow-auto">
            <table className="w-full min-w-[420px] border-collapse text-sm">
              <tbody>
                {data.schedule.map((p) => (
                  <tr key={p.index} className="border-t border-white/5">
                    <td className="px-5 py-2 font-mono text-mv-dim">{p.index}</td>
                    <td className="px-2.5 py-2">{format(p.at, "d MMM yyyy")}</td>
                    <td className="px-2.5 py-2 text-right font-mono">{formatUsd(p.cents)}</td>
                    <td className="px-5 py-2">{p.paidAt ? <StatusPill tone="success">Paid</StatusPill> : <StatusPill tone="neutral">Upcoming</StatusPill>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <div className="flex w-full min-w-0 flex-col gap-5 lg:flex-[1_1_300px]">
          {inv.status === "active" ? (
            <Card className="p-5">
              <CardTitle className="text-base">Admin actions</CardTitle>
              <Button variant="secondary" className="mt-3 w-full" disabled={!data.overdue} onClick={() => setDialog("payout")}>
                Run due payout now
              </Button>
              {!data.overdue ? <p className="mt-1.5 text-xs text-mv-dim">Available only when a payout is overdue.</p> : null}
              <label htmlFor="cancel-reason" className="mt-5 block text-xs uppercase tracking-[0.12em] text-mv-muted">
                Cancellation reason (internal)
              </label>
              <textarea id="cancel-reason" rows={3} value={reason} onChange={(e) => { setReason(e.target.value); setError(undefined); }} className="mt-2 w-full resize-y rounded-xl border border-white/12 bg-mv-ink-2 px-3.5 py-3 text-sm focus:border-mv-crimson focus:outline-none" />
              <FieldError id="cancel-err" message={error} />
              <Button variant="danger-outline" className="mt-3 w-full" onClick={() => (reason.trim().length < 10 ? setError("Give a reason of at least 10 characters.") : setDialog("cancel"))}>
                Cancel investment
              </Button>
            </Card>
          ) : null}
          <Card className="p-5">
            <CardTitle className="text-base">Ledger entries</CardTitle>
            <ul className="mt-2 divide-y divide-white/5">
              {data.ledger.map((e) => (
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

      <ConfirmDialog open={dialog === "cancel"} onOpenChange={(o) => !o && setDialog(null)} title={`Cancel ${inv.ref}?`} confirmLabel="Cancel investment" tone="danger" loading={busy} onConfirm={() => void act("cancel")}>
        <p>
          {formatUsd(inv.principalCents)} principal returns to {inv.user.name}&apos;s available balance now. The {formatUsd(inv.paidEarningsCents)} already paid stays. Future payouts stop and the user is emailed. This is
          audited with your reason.
        </p>
      </ConfirmDialog>
      <ConfirmDialog open={dialog === "payout"} onOpenChange={(o) => !o && setDialog(null)} title="Run the overdue payout now?" confirmLabel="Run payout" loading={busy} onConfirm={() => void act("payout")}>
        <p>Credits the next scheduled payout exactly as the cron would. It&apos;s idempotent — it can&apos;t pay the same payout twice.</p>
      </ConfirmDialog>
    </div>
  );
}
