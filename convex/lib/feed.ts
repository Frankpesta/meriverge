import type { Doc, Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";

// Unified transaction feed (docs/05 §11): ledger entries + deposits that never touched the ledger
// (pending / rejected / cancelled). Withdrawals appear once via their hold entry (status from the withdrawal);
// the "completed" entry only moves pending → out and is hidden to avoid a duplicate row.

export type FeedCategory = "deposits" | "withdrawals" | "investments" | "earnings" | "referrals" | "adjustments";
export type FeedRow = {
  kind: "ledger" | "deposit";
  id: string;
  ref: string;
  title: string;
  subtitle: string;
  status: string;
  category: FeedCategory;
  amountCents: number; // signed effect on the user's spendable money (available + earnings)
  createdAt: number;
  href: string;
};

const DEPOSIT_STATUS: Record<string, string> = { pending: "Pending", rejected: "Rejected", cancelled: "Cancelled", deposited: "Deposited" };
const WITHDRAWAL_STATUS: Record<string, string> = { pending: "Pending", completed: "Completed", rejected: "Rejected", cancelled: "Cancelled" };
const INVESTMENT_STATUS: Record<string, string> = { active: "Active", matured: "Matured", reinvested: "Reinvested", cancelled: "Cancelled" };

export async function ledgerRow(ctx: QueryCtx, e: Doc<"ledgerEntries">): Promise<FeedRow | null> {
  const spend = e.dAvailable + e.dEarnings;
  const base = { kind: "ledger" as const, id: e._id, ref: e.ref, createdAt: e.createdAt, href: `/dashboard/transactions/${e._id}` };
  switch (e.type) {
    case "deposit":
      return { ...base, title: "Deposit", subtitle: e.description.replace(/^Deposit · /, ""), status: "Deposited", category: "deposits", amountCents: e.dAvailable };
    case "withdrawal_hold": {
      const w = e.withdrawalId ? await ctx.db.get("withdrawals", e.withdrawalId) : null;
      return {
        ...base,
        title: "Withdrawal",
        subtitle: w ? `${w.coin} · ${w.network}` : e.description,
        status: w ? WITHDRAWAL_STATUS[w.status] : "Pending",
        category: "withdrawals",
        amountCents: -e.dPendingWithdrawal,
        href: w ? `/dashboard/withdrawals/${w._id}` : base.href,
      };
    }
    case "withdrawal_release":
      return { ...base, title: "Withdrawal returned", subtitle: e.description, status: "Returned", category: "withdrawals", amountCents: e.dAvailable };
    case "withdrawal_complete":
      return null;
    case "investment": {
      const inv = e.investmentId ? await ctx.db.get("investments", e.investmentId) : null;
      return { ...base, title: "Investment", subtitle: inv?.terms.name ?? e.description, status: inv ? INVESTMENT_STATUS[inv.status] : "Active", category: "investments", amountCents: spend };
    }
    case "earning":
      return { ...base, title: "Earnings", subtitle: e.description, status: "Credited", category: "earnings", amountCents: e.dEarnings };
    case "maturity_release":
      return { ...base, title: "Principal released", subtitle: e.description.replace(/^Principal released · /, ""), status: "Matured", category: "investments", amountCents: e.dAvailable };
    case "reinvest":
      return { ...base, title: "Auto-reinvested", subtitle: e.description.replace(/^Auto-reinvested · /, ""), status: "Active", category: "investments", amountCents: e.dAvailable };
    case "investment_cancel":
      return { ...base, title: "Investment cancelled", subtitle: e.description.replace(/^Investment cancelled · /, ""), status: "Returned", category: "investments", amountCents: e.dAvailable };
    case "referral_reward":
      return { ...base, title: "Referral reward", subtitle: e.description.replace(/^Referral reward · /, ""), status: "Credited", category: "referrals", amountCents: e.dAvailable };
    case "admin_credit":
    case "admin_debit":
      // Only the user-facing note (description) — never the internal reason.
      return { ...base, title: "Balance adjustment", subtitle: e.description, status: "Completed", category: "adjustments", amountCents: spend };
  }
}

export function depositRow(d: Doc<"deposits">): FeedRow {
  return {
    kind: "deposit",
    id: d._id,
    ref: d.ref,
    title: "Deposit",
    subtitle: `${d.coin} · ${d.network}`,
    status: DEPOSIT_STATUS[d.status],
    category: "deposits",
    amountCents: d.status === "pending" ? d.claimedCents : 0,
    createdAt: d.createdAt,
    href: `/dashboard/deposits/${d._id}`,
  };
}

/** Merged, newest-first feed for one user since `since` (bounded reads). */
export async function buildFeed(ctx: QueryCtx, userId: Id<"users">, since: number, limit = 2000): Promise<FeedRow[]> {
  const entries = await ctx.db
    .query("ledgerEntries")
    .withIndex("by_user_time", (q) => q.eq("userId", userId).gte("createdAt", since))
    .order("desc")
    .take(limit);
  const deposits = await ctx.db
    .query("deposits")
    .withIndex("by_user_time", (q) => q.eq("userId", userId).gte("createdAt", since))
    .order("desc")
    .take(500);
  const rows: FeedRow[] = [];
  for (const e of entries) {
    const r = await ledgerRow(ctx, e);
    if (r) rows.push(r);
  }
  for (const d of deposits) if (d.status !== "deposited") rows.push(depositRow(d));
  return rows.sort((a, b) => b.createdAt - a.createdAt);
}
