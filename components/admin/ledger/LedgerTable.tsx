"use client";

import { format } from "date-fns";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatUsd } from "@/lib/format";
import { cn } from "@/lib/utils";

// docs/06 §10 columns: time, ref, user, type, description, Δ available/earnings/invested/pending, created by.
export const LEDGER_TYPE_LABEL: Record<string, string> = {
  deposit: "Deposit",
  withdrawal_hold: "Withdrawal hold",
  withdrawal_release: "Withdrawal returned",
  withdrawal_complete: "Withdrawal sent",
  investment: "Investment",
  earning: "Earning",
  maturity_release: "Maturity release",
  reinvest: "Reinvest",
  referral_reward: "Referral reward",
  admin_credit: "Admin credit",
  admin_debit: "Admin debit",
  investment_cancel: "Investment cancelled",
};

export type LedgerRow = {
  id: string;
  ref: string;
  type: string;
  description: string;
  dAvailable: number;
  dEarnings: number;
  dInvested: number;
  dPendingWithdrawal: number;
  after: { available: number; earnings: number; invested: number; pendingWithdrawal: number };
  createdAt: number;
  createdBy?: string;
  user: { id: string; name: string; email: string; publicRef: string };
};

export function Delta({ cents }: { cents: number }) {
  if (cents === 0) return <span className="text-mv-dim">—</span>;
  return <span className={cn("font-mono tabular", cents > 0 ? "text-mv-signal" : "text-mv-text")}>{formatUsd(cents, { sign: true })}</span>;
}

export function LedgerTable({ rows, showUser = true, showAfter = false }: { rows: LedgerRow[]; showUser?: boolean; showAfter?: boolean }) {
  const router = useRouter();
  const th = "px-3 py-3 text-left text-[11px] font-medium uppercase tracking-[0.12em] text-mv-dim";
  return (
    <table className="w-full min-w-[1080px] border-collapse text-sm">
      <thead className="sticky top-0 bg-mv-surface">
        <tr>
          <th className={cn(th, "pl-5")}>Time</th>
          <th className={th}>Ref</th>
          {showUser ? <th className={th}>User</th> : null}
          <th className={th}>Type</th>
          <th className={th}>Description</th>
          <th className={cn(th, "text-right")}>Δ Available</th>
          <th className={cn(th, "text-right")}>Δ Earnings</th>
          <th className={cn(th, "text-right")}>Δ Invested</th>
          <th className={cn(th, "text-right")}>Δ Pending</th>
          {showAfter ? <th className={cn(th, "text-right")}>Available after</th> : null}
          <th className={cn(th, "pr-5")}>By</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((e) => (
          <tr key={e.id} className="cursor-pointer border-t border-white/5 hover:bg-white/3" onClick={() => router.push(`/admin/transactions/${e.id}`)}>
            <td className="whitespace-nowrap py-3 pl-5 pr-3 text-[13px] text-mv-muted">{format(e.createdAt, "d MMM yy, HH:mm")}</td>
            <td className="px-3 py-3">
              <Link href={`/admin/transactions/${e.id}`} onClick={(ev) => ev.stopPropagation()} className="font-mono text-[13px] hover:underline">
                {e.ref}
              </Link>
            </td>
            {showUser ? (
              <td className="px-3 py-3">
                <Link href={`/admin/users/${e.user.id}`} onClick={(ev) => ev.stopPropagation()} className="hover:underline">
                  {e.user.name}
                </Link>
                <span className="block font-mono text-[11px] text-mv-dim">{e.user.publicRef}</span>
              </td>
            ) : null}
            <td className="whitespace-nowrap px-3 py-3">{LEDGER_TYPE_LABEL[e.type] ?? e.type}</td>
            <td className="max-w-[240px] truncate px-3 py-3 text-mv-muted">{e.description}</td>
            <td className="px-3 py-3 text-right"><Delta cents={e.dAvailable} /></td>
            <td className="px-3 py-3 text-right"><Delta cents={e.dEarnings} /></td>
            <td className="px-3 py-3 text-right"><Delta cents={e.dInvested} /></td>
            <td className="px-3 py-3 text-right"><Delta cents={e.dPendingWithdrawal} /></td>
            {showAfter ? <td className="px-3 py-3 text-right font-mono tabular text-mv-muted">{formatUsd(e.after.available)}</td> : null}
            <td className="py-3 pl-3 pr-5 text-[13px] text-mv-muted">{e.createdBy ?? "System"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
