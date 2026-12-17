import { v } from "convex/values";
import { query } from "./_generated/server";
import { requireApprovedUser } from "./lib/auth";
import { buildFeed, ledgerRow } from "./lib/feed";
import { getBalanceRow } from "./lib/ledger";

// docs/05 §11–12.
const DAY = 86_400_000;
const PAGE = 25;

const vRow = v.object({
  kind: v.union(v.literal("ledger"), v.literal("deposit")),
  id: v.string(),
  ref: v.string(),
  title: v.string(),
  subtitle: v.string(),
  status: v.string(),
  category: v.string(),
  amountCents: v.number(),
  createdAt: v.number(),
  href: v.string(),
});

export const feed = query({
  args: {
    category: v.union(v.literal("all"), v.literal("deposits"), v.literal("withdrawals"), v.literal("investments"), v.literal("earnings"), v.literal("referrals"), v.literal("adjustments")),
    period: v.union(v.literal("30d"), v.literal("90d"), v.literal("year"), v.literal("all")),
    search: v.optional(v.string()),
    page: v.number(),
    /** Client clock rounded to the minute (queries must not read the time). */
    now: v.number(),
  },
  returns: v.object({
    rows: v.array(vRow),
    total: v.number(),
    page: v.number(),
    pages: v.number(),
    summary: v.object({ depositedCents: v.number(), withdrawnCents: v.number(), earningsCents: v.number(), pendingCents: v.number() }),
  }),
  handler: async (ctx, args) => {
    const user = await requireApprovedUser(ctx);
    const since =
      args.period === "30d" ? args.now - 30 * DAY : args.period === "90d" ? args.now - 90 * DAY : args.period === "year" ? Date.UTC(new Date(args.now).getUTCFullYear(), 0, 1) : 0;
    let rows = await buildFeed(ctx, user._id, since);
    if (args.category !== "all") rows = rows.filter((r) => r.category === args.category);
    const term = args.search?.trim().toUpperCase();
    if (term) rows = rows.filter((r) => r.ref.toUpperCase().includes(term));
    const pages = Math.max(1, Math.ceil(rows.length / PAGE));
    const page = Math.min(Math.max(1, Math.floor(args.page)), pages);

    const balance = await getBalanceRow(ctx, user._id);
    const pendingDeposits = await ctx.db.query("deposits").withIndex("by_user_status", (q) => q.eq("userId", user._id).eq("status", "pending")).take(50);
    return {
      rows: rows.slice((page - 1) * PAGE, page * PAGE),
      total: rows.length,
      page,
      pages,
      summary: {
        depositedCents: balance?.lifetimeDepositedCents ?? 0,
        withdrawnCents: balance?.lifetimeWithdrawnCents ?? 0,
        earningsCents: balance?.lifetimeEarningsCents ?? 0,
        pendingCents: pendingDeposits.reduce((s, d) => s + d.claimedCents, 0) + (balance?.pendingWithdrawalCents ?? 0),
      },
    };
  },
});

const vBuckets = v.object({ available: v.number(), earnings: v.number(), invested: v.number(), pendingWithdrawal: v.number() });

/** Ledger entry detail with before → after balances (docs/05 §12). Adjustments show only the user-facing note. */
export const get = query({
  args: { entryId: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      row: vRow,
      type: v.string(),
      description: v.string(),
      before: vBuckets,
      after: vBuckets,
      links: v.object({ depositId: v.optional(v.string()), withdrawalId: v.optional(v.string()), investmentId: v.optional(v.string()) }),
    }),
  ),
  handler: async (ctx, args) => {
    const user = await requireApprovedUser(ctx);
    const id = ctx.db.normalizeId("ledgerEntries", args.entryId);
    if (id === null) return null;
    const e = await ctx.db.get("ledgerEntries", id);
    if (e === null || e.userId !== user._id) return null;
    const row = (await ledgerRow(ctx, e)) ?? {
      kind: "ledger" as const,
      id: e._id,
      ref: e.ref,
      title: "Withdrawal sent",
      subtitle: e.description,
      status: "Completed",
      category: "withdrawals" as const,
      amountCents: -e.dPendingWithdrawal,
      createdAt: e.createdAt,
      href: `/dashboard/transactions/${e._id}`,
    };
    return {
      row: { ...row, href: `/dashboard/transactions/${e._id}` },
      type: e.type,
      description: e.description,
      before: {
        available: e.after.available - e.dAvailable,
        earnings: e.after.earnings - e.dEarnings,
        invested: e.after.invested - e.dInvested,
        pendingWithdrawal: e.after.pendingWithdrawal - e.dPendingWithdrawal,
      },
      after: e.after,
      links: { depositId: e.depositId, withdrawalId: e.withdrawalId, investmentId: e.investmentId },
    };
  },
});

