"use client";

import { useQuery } from "convex/react";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Card, CardTitle, SkeletonBlock } from "@/components/dashboard/primitives";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { formatUsd } from "@/lib/format";
import { WalletForm } from "./WalletForm";

// docs/06 §13 wallet detail: config + totals. (Per-wallet deposit history uses the payments queue search.)
export function WalletDetail({ walletId }: { walletId: Id<"wallets"> }) {
  const w = useQuery(api.admin.wallets.get, { walletId });
  if (w === undefined) return <SkeletonBlock className="h-[520px]" />;
  if (w === null) return <Card className="p-8 text-mv-muted">Wallet not found or deleted.</Card>;
  return (
    <div className="flex max-w-[1000px] flex-col gap-5">
      <Link href="/admin/wallets" className="inline-flex items-center gap-1.5 self-start text-sm text-mv-muted hover:text-mv-text">
        <ArrowLeft className="size-4" aria-hidden="true" /> Wallets &amp; fees
      </Link>
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        {[
          ["Deposits received", String(w.depositedCount)],
          ["Total credited", formatUsd(w.depositedCents)],
          ["Pending now", String(w.pendingCount)],
        ].map(([k, val]) => (
          <Card key={k} className="p-5">
            <p className="text-[13px] text-mv-muted">{k}</p>
            <p className="mt-2 font-display text-2xl font-semibold tabular">{val}</p>
          </Card>
        ))}
      </div>
      {w.pendingCount > 0 ? (
        <Card className="border-mv-gold/35 bg-mv-gold/6 p-4 text-sm text-mv-pill-pending">
          This wallet has pending deposits, so its coin, network and address are locked. Resolve them in{" "}
          <Link href="/admin/payments" className="font-semibold underline">
            Deposits &amp; withdrawals
          </Link>{" "}
          or add a new wallet instead.
        </Card>
      ) : null}
      <WalletForm
        key={w.id}
        walletId={w.id}
        initial={{
          coin: w.coin,
          networkKey: w.networkKey,
          address: w.address,
          label: w.label ?? "",
          minDepositCents: w.minDepositCents,
          minWithdrawalCents: w.minWithdrawalCents,
          withdrawalFeeCents: w.withdrawalFeeCents,
          withdrawalsEnabled: w.withdrawalsEnabled,
          isActive: w.isActive,
        }}
      />
      <Card className="p-5 text-sm text-mv-muted">
        <CardTitle className="text-base text-mv-text">History</CardTitle>
        <p className="mt-2">Every change to this wallet is recorded in the backend audit log with your admin ID.</p>
      </Card>
    </div>
  );
}
