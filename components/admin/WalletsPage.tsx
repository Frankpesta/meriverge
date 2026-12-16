"use client";

import { useMutation, useQuery } from "convex/react";
import { Wallet } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { CoinBadge } from "@/components/brand/CoinBadge";
import { Card, CardTitle, EmptyState, SkeletonBlock } from "@/components/dashboard/primitives";
import { MoneyInput } from "@/components/forms/MoneyInput";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { errorInfo, toastError } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "./ConfirmDialog";
import { WalletForm } from "./WalletForm";

// docs/06 §13 + AdminWallets.dc.html.

function FeesTable({ wallets }: { wallets: NonNullable<ReturnType<typeof useQuery<typeof api.admin.wallets.list>>> }) {
  const save = useMutation(api.admin.wallets.updateFees);
  const [edits, setEdits] = useState<Record<string, { minDepositCents: number | null; minWithdrawalCents: number | null; withdrawalFeeCents: number | null }>>({});
  const [busy, setBusy] = useState(false);
  const row = (w: (typeof wallets)[number]) => edits[w.id] ?? { minDepositCents: w.minDepositCents, minWithdrawalCents: w.minWithdrawalCents, withdrawalFeeCents: w.withdrawalFeeCents };
  const dirty = Object.keys(edits).length > 0;

  async function onSave() {
    const rows = wallets.map((w) => ({ walletId: w.id, ...row(w) }));
    if (rows.some((r) => r.minDepositCents === null || r.minWithdrawalCents === null || r.withdrawalFeeCents === null)) {
      toast.error("Fill in every amount before saving.");
      return;
    }
    setBusy(true);
    try {
      await save({ rows: rows as Array<{ walletId: Id<"wallets">; minDepositCents: number; minWithdrawalCents: number; withdrawalFeeCents: number }> });
      setEdits({});
      toast.success("Fees & minimums saved");
    } catch (err) {
      toast.error(errorInfo(err).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="w-full min-w-0 py-2 lg:flex-[2_1_560px]" aria-label="Fees and minimums">
      <div className="flex flex-wrap items-center justify-between gap-3 px-[22px] pb-1.5 pt-4">
        <CardTitle className="text-[17px]">Fees &amp; minimums</CardTitle>
        <Button size="sm" disabled={!dirty} loading={busy} onClick={() => void onSave()}>
          Save
        </Button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] border-collapse text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-[0.12em] text-mv-dim">
              <th className="px-[22px] py-3 font-medium">Coin &amp; network</th>
              <th className="px-2.5 py-3 font-medium">Min deposit</th>
              <th className="px-2.5 py-3 font-medium">Min withdrawal</th>
              <th className="px-[22px] py-3 font-medium">Withdrawal fee</th>
            </tr>
          </thead>
          <tbody>
            {wallets.map((w) => {
              const r = row(w);
              const change = (k: keyof typeof r, c: number | null) => setEdits((e) => ({ ...e, [w.id]: { ...r, [k]: c } }));
              return (
                <tr key={w.id} className="border-t border-white/5">
                  <td className="px-[22px] py-3 font-semibold">
                    {w.coin} · {w.network}
                  </td>
                  <td className="max-w-[150px] px-2.5 py-2.5">
                    <MoneyInput aria-label={`${w.coin} ${w.network} minimum deposit`} valueCents={r.minDepositCents} onChangeCents={(c) => change("minDepositCents", c)} className="py-2.5 text-sm" />
                  </td>
                  <td className="max-w-[150px] px-2.5 py-2.5">
                    <MoneyInput aria-label={`${w.coin} ${w.network} minimum withdrawal`} valueCents={r.minWithdrawalCents} onChangeCents={(c) => change("minWithdrawalCents", c)} className="py-2.5 text-sm" />
                  </td>
                  <td className="max-w-[150px] px-[22px] py-2.5">
                    <MoneyInput aria-label={`${w.coin} ${w.network} withdrawal fee`} valueCents={r.withdrawalFeeCents} onChangeCents={(c) => change("withdrawalFeeCents", c)} className="py-2.5 text-sm" />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function ReferralCard() {
  const current = useQuery(api.admin.settings.referral);
  const save = useMutation(api.admin.settings.updateReferral);
  const [pct, setPct] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const value = pct ?? (current ? String(current.referralBps / 100) : "");
  return (
    <Card className="w-full min-w-0 p-[22px] lg:flex-[1_1_300px]" aria-label="Referral rate">
      <CardTitle className="text-[17px]">Referral reward</CardTitle>
      <p className="mt-1.5 text-[13px] leading-normal text-mv-muted">Percentage of a referred user&apos;s first approved deposit, credited to the referrer.</p>
      <div className="mt-4 flex items-center gap-2.5">
        <input
          aria-label="Referral percentage"
          inputMode="decimal"
          value={value}
          onChange={(e) => setPct(e.target.value.replace(/[^\d.]/g, ""))}
          className="w-[100px] rounded-[11px] border border-white/12 bg-mv-ink-2 px-3.5 py-3 font-mono text-xl focus:border-mv-crimson focus:outline-none"
        />
        <span className="text-xl text-mv-muted">%</span>
      </div>
      <Button
        className="mt-4 w-full"
        loading={busy}
        disabled={pct === null}
        onClick={() => {
          const bps = Math.round(Number(value) * 100);
          if (!Number.isFinite(bps)) return;
          setBusy(true);
          void save({ referralBps: bps })
            .then(() => {
              setPct(null);
              toast.success("Referral rate saved");
            }, toastError)
            .finally(() => setBusy(false));
        }}
      >
        Save settings
      </Button>
      <p className="mt-3 text-xs text-mv-dim">Changes are logged with your admin ID.</p>
    </Card>
  );
}

export function WalletsPage() {
  const wallets = useQuery(api.admin.wallets.list);
  const toggle = useMutation(api.admin.wallets.toggleActive);
  const remove = useMutation(api.admin.wallets.remove);
  const [deleting, setDeleting] = useState<{ id: Id<"wallets">; name: string } | null>(null);
  const [busy, setBusy] = useState(false);

  if (wallets === undefined) return <SkeletonBlock className="h-[640px]" />;
  const active = wallets.filter((w) => w.isActive).length;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col items-start gap-5 lg:flex-row">
        <section className="w-full min-w-0 lg:flex-[2_1_560px]" aria-label="Deposit wallets">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="m-0 font-display text-lg font-semibold">Deposit wallets</h2>
            <span className="text-[13px] text-mv-dim">{active} active · shown to users on the deposit page</span>
          </div>
          {wallets.length === 0 ? (
            <Card className="mt-3.5">
              <EmptyState icon={Wallet} title="No wallets yet" body="Add the company wallets users should deposit into." />
            </Card>
          ) : (
            <div className="mt-3.5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 2xl:grid-cols-3">
              {wallets.map((w) => (
                <article
                  key={w.id}
                  className={cn(
                    "rounded-[20px] border border-mv-line bg-mv-surface p-[18px] transition-[transform,border-color,opacity] duration-300 hover:-translate-y-[3px] hover:border-mv-crimson/45 motion-reduce:hover:translate-y-0",
                    !w.isActive && "opacity-55",
                  )}
                >
                  <div className="flex items-center gap-3">
                    <CoinBadge coin={w.coin} size={40} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{w.coin}</span>
                      <span className="block truncate text-xs text-mv-dim">
                        {w.network}
                        {w.label ? ` · ${w.label}` : ""}
                      </span>
                    </span>
                    <Switch
                      checked={w.isActive}
                      aria-label={`${w.coin} ${w.network} active`}
                      onCheckedChange={(c) => void toggle({ walletId: w.id, isActive: c }).then(() => toast.success(c ? "Wallet shown to users" : "Wallet hidden from users"), toastError)}
                    />
                  </div>
                  <code className="mt-3.5 block break-all rounded-[10px] bg-mv-ink-2 px-3 py-2.5 font-mono text-xs text-mv-text-2">{w.address}</code>
                  <div className="mt-3 flex items-center justify-between text-xs text-mv-dim">
                    <span>
                      {w.isActive ? "" : "Inactive · "}
                      {w.depositedCount} deposit{w.depositedCount === 1 ? "" : "s"}
                      {w.pendingCount ? ` · ${w.pendingCount} pending` : ""}
                    </span>
                    <span className="flex gap-1 font-semibold">
                      <Link href={`/admin/wallets/${w.id}`} className="rounded-md px-2 py-1.5 text-mv-text-2 hover:bg-white/5">
                        Edit
                      </Link>
                      <button type="button" className="rounded-md px-2 py-1.5 text-mv-pill-danger hover:bg-mv-danger/10" onClick={() => setDeleting({ id: w.id, name: `${w.coin} · ${w.network}` })}>
                        Delete
                      </button>
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
        <div className="w-full min-w-0 lg:flex-[1_1_300px]">
          <WalletForm compact onSaved={() => undefined} />
        </div>
      </div>
      <div className="flex flex-col items-start gap-5 lg:flex-row">
        {wallets.length > 0 ? <FeesTable wallets={wallets} /> : null}
        <ReferralCard />
      </div>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.name}?`}
        confirmLabel="Delete wallet"
        tone="danger"
        loading={busy}
        onConfirm={() => {
          if (!deleting) return;
          setBusy(true);
          void remove({ walletId: deleting.id })
            .then(() => {
              toast.success("Wallet deleted");
              setDeleting(null);
            }, toastError)
            .finally(() => setBusy(false));
        }}
      >
        <p>It disappears from the deposit page and can&apos;t receive new deposits. Past deposits keep their record of this address. Wallets with pending deposits can&apos;t be deleted.</p>
      </ConfirmDialog>
    </div>
  );
}
