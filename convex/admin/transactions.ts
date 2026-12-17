import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import type { Doc } from "../_generated/dataModel";
import { query, type QueryCtx } from "../_generated/server";
import { beforeOf, shapeAdminEntry } from "../lib/adminLedger";
import { requireAdmin } from "../lib/auth";
import { displayName } from "../lib/labels";
import { vLedgerType } from "../lib/validators";

// docs/06 §10–11: global ledger across users. Adjustment reasons are visible here (admin-only); the audit log is not.

const filterArgs = {
  type: v.optional(vLedgerType),
  from: v.optional(v.number()),
  to: v.optional(v.number()),
  userId: v.optional(v.id("users")),
  /** Size of the largest bucket change, in cents (either direction). */
  minCents: v.optional(v.number()),
  maxCents: v.optional(v.number()),
  search: v.optional(v.string()),
};
type Filters = {
  type?: Doc<"ledgerEntries">["type"];
  from?: number;
  to?: number;
  userId?: Doc<"users">["_id"];
  minCents?: number;
  maxCents?: number;
  search?: string;
};

const FIELDS = ["dAvailable", "dEarnings", "dInvested", "dPendingWithdrawal"] as const;

function buildQuery(ctx: QueryCtx, f: Filters) {
  const ref = f.search?.trim().toUpperCase();
  const from = f.from ?? 0;
  const to = f.to ?? Number.MAX_SAFE_INTEGER;
  const base = ctx.db.query("ledgerEntries");
  const q = ref
    ? base.withIndex("by_ref", (i) => i.eq("ref", ref))
    : f.userId && f.type
      ? base.withIndex("by_user_type_time", (i) => i.eq("userId", f.userId!).eq("type", f.type!).gte("createdAt", from).lt("createdAt", to))
      : f.userId
        ? base.withIndex("by_user_time", (i) => i.eq("userId", f.userId!).gte("createdAt", from).lt("createdAt", to))
        : f.type
          ? base.withIndex("by_type_time", (i) => i.eq("type", f.type!).gte("createdAt", from).lt("createdAt", to))
          : base.withIndex("by_time", (i) => i.gte("createdAt", from).lt("createdAt", to));
  const min = Math.max(1, f.minCents ?? 1);
  const max = f.maxCents ?? Number.MAX_SAFE_INTEGER;
  const needsAmount = f.minCents !== undefined || f.maxCents !== undefined;
  // A ref search uses the ref index, so the other filters are applied as filters there.
  return q
    .filter((x) => {
      const conds = [];
      if (ref && f.type) conds.push(x.eq(x.field("type"), f.type));
      if (ref && f.userId) conds.push(x.eq(x.field("userId"), f.userId));
      if (ref && f.from !== undefined) conds.push(x.gte(x.field("createdAt"), from));
      if (ref && f.to !== undefined) conds.push(x.lt(x.field("createdAt"), to));
      if (needsAmount) {
        conds.push(
          x.or(
            ...FIELDS.map((k) =>
              x.or(x.and(x.gte(x.field(k), min), x.lte(x.field(k), max)), x.and(x.lte(x.field(k), -min), x.gte(x.field(k), -max))),
            ),
          ),
        );
      }
      return conds.length ? x.and(...conds) : true;
    })
    .order("desc");
}

export const list = query({
  args: { ...filterArgs, paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const page = await buildQuery(ctx, args).paginate(args.paginationOpts);
    const cache = new Map<string, Doc<"users"> | null>();
    return { ...page, page: await Promise.all(page.page.map((e) => shapeAdminEntry(ctx, e, cache))) };
  },
});

const TOTALS_CAP = 5000;

/** Sum of each bucket change for the current filter (first 5,000 matches; `capped` says when there were more). */
export const totals = query({
  args: filterArgs,
  returns: v.object({
    count: v.number(),
    capped: v.boolean(),
    dAvailable: v.number(),
    dEarnings: v.number(),
    dInvested: v.number(),
    dPendingWithdrawal: v.number(),
  }),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const rows = await buildQuery(ctx, args).take(TOTALS_CAP + 1);
    const used = rows.slice(0, TOTALS_CAP);
    const sum = (k: (typeof FIELDS)[number]) => used.reduce((s, e) => s + e[k], 0);
    return {
      count: used.length,
      capped: rows.length > TOTALS_CAP,
      dAvailable: sum("dAvailable"),
      dEarnings: sum("dEarnings"),
      dInvested: sum("dInvested"),
      dPendingWithdrawal: sum("dPendingWithdrawal"),
    };
  },
});

export const get = query({
  args: { entryId: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const id = ctx.db.normalizeId("ledgerEntries", args.entryId);
    const e = id ? await ctx.db.get("ledgerEntries", id) : null;
    if (e === null) return null;
    const adj = e.adjustmentId ? await ctx.db.get("adjustments", e.adjustmentId) : null;
    const adjAdmin = adj ? await ctx.db.get("users", adj.adminId) : null;
    return {
      ...(await shapeAdminEntry(ctx, e)),
      before: beforeOf(e),
      links: {
        depositId: e.depositId,
        withdrawalId: e.withdrawalId,
        investmentId: e.investmentId,
        referralRewardId: e.referralRewardId,
      },
      adjustment: adj
        ? {
            reason: adj.reason,
            admin: adjAdmin ? displayName(adjAdmin) : "Unknown",
            bucket: adj.bucket,
            direction: adj.direction,
            amountCents: adj.amountCents,
            notifyUser: adj.notifyUser,
            userFacingNote: adj.userFacingNote,
          }
        : null,
    };
  },
});
