import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import type { Doc } from "../_generated/dataModel";
import { mutation, query } from "../_generated/server";
import { shapeInvestment } from "../investments";
import { writeAudit } from "../lib/audit";
import { requireAdmin } from "../lib/auth";
import { payNext, scheduleOf, termsOf } from "../lib/engine";
import { fail } from "../lib/errors";
import { displayName } from "../lib/labels";
import { postLedgerEntry } from "../lib/ledger";
import { notify } from "../lib/notify";
import { payoutTimes } from "../lib/schedule";
import { vInvestmentStatus, vService } from "../lib/validators";

// docs/06 §8–9 + docs/04 §9 admin.investments.cancel.
const DAY = 86_400_000;

async function withUser(ctx: Parameters<typeof shapeInvestment>[0] & { db: { get: (t: "users", id: Doc<"users">["_id"]) => Promise<Doc<"users"> | null> } }, inv: Doc<"investments">) {
  const user = await ctx.db.get("users", inv.userId);
  return {
    ...(await shapeInvestment(ctx, inv)),
    user: { id: inv.userId, name: user ? displayName(user) : "Unknown", email: user?.email ?? "", publicRef: user?.publicRef ?? "" },
  };
}

export const list = query({
  args: {
    status: vInvestmentStatus,
    service: v.optional(vService),
    maturingWithinDays: v.optional(v.number()),
    /** Client clock rounded to the minute (queries must not read the time themselves). */
    now: v.number(),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const page = await ctx.db
      .query("investments")
      .withIndex("by_status_end", (q) => {
        const base = q.eq("status", args.status);
        return args.maturingWithinDays !== undefined ? base.lte("endAt", args.now + args.maturingWithinDays * DAY) : base;
      })
      .order(args.maturingWithinDays !== undefined ? "asc" : "desc")
      .paginate(args.paginationOpts);
    const rows = args.service ? page.page.filter((i) => i.terms.service === args.service) : page.page;
    return { ...page, page: await Promise.all(rows.map((i) => withUser(ctx, i))) };
  },
});

/** AUM, payouts due in the next 7 days, maturities in the next 30 days (bounded scans). */
export const summary = query({
  args: { now: v.number() },
  returns: v.object({ aumCents: v.number(), activeCount: v.number(), payoutsNext7Cents: v.number(), maturitiesNext30Cents: v.number(), maturitiesNext30: v.number() }),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const now = args.now;
    const active = await ctx.db.query("investments").withIndex("by_status_end", (q) => q.eq("status", "active")).take(5000);
    let payouts = 0;
    for (const inv of active) {
      if (inv.nextPayoutAt === undefined || inv.nextPayoutAt > now + 7 * DAY) continue;
      const s = scheduleOf(inv);
      const times = payoutTimes(termsOf(inv), s);
      for (let k = inv.payoutsMade + 1; k <= s.payoutsTotal && times[k - 1] <= now + 7 * DAY; k++) {
        payouts += k === s.payoutsTotal ? s.lastPayoutCents : s.perPayoutCents;
      }
    }
    const maturing = active.filter((i) => i.endAt <= now + 30 * DAY);
    return {
      aumCents: active.reduce((s, i) => s + i.principalCents, 0),
      activeCount: active.length,
      payoutsNext7Cents: payouts,
      maturitiesNext30Cents: maturing.reduce((s, i) => s + i.principalCents, 0),
      maturitiesNext30: maturing.length,
    };
  },
});

export const get = query({
  args: { investmentId: v.id("investments"), now: v.number() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const inv = await ctx.db.get("investments", args.investmentId);
    if (inv === null) return null;
    const s = scheduleOf(inv);
    const times = payoutTimes(termsOf(inv), s);
    const paid = await ctx.db.query("payouts").withIndex("by_investment", (q) => q.eq("investmentId", inv._id)).take(2000);
    const paidBy = new Map(paid.map((p) => [p.index, p]));
    const ledger = await ctx.db.query("ledgerEntries").withIndex("by_investment", (q) => q.eq("investmentId", inv._id)).order("desc").take(50);
    return {
      investment: await withUser(ctx, inv),
      overdue: inv.status === "active" && inv.nextPayoutAt !== undefined && inv.nextPayoutAt <= args.now,
      schedule: times.map((at, i) => {
        const p = paidBy.get(i + 1);
        return { index: i + 1, at, cents: p ? p.amountCents : i + 1 === s.payoutsTotal ? s.lastPayoutCents : s.perPayoutCents, paidAt: p?.paidAt };
      }),
      ledger: ledger.map((e) => ({ id: e._id, ref: e.ref, type: e.type, description: e.description, dAvailable: e.dAvailable, dEarnings: e.dEarnings, dInvested: e.dInvested, createdAt: e.createdAt })),
    };
  },
});

export const cancel = mutation({
  args: { investmentId: v.id("investments"), reason: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const reason = args.reason.trim();
    if (reason.length < 10) fail("VALIDATION", "Give a reason of at least 10 characters.");
    const inv = await ctx.db.get("investments", args.investmentId);
    if (inv === null) fail("NOT_FOUND", "Investment not found.");
    if (inv.status !== "active") fail("INVALID_STATE", `This investment is already ${inv.status}.`);
    const entry = await postLedgerEntry(ctx, {
      userId: inv.userId,
      type: "investment_cancel",
      description: `Investment cancelled · ${inv.terms.name}`,
      dInvested: -inv.principalCents,
      dAvailable: inv.principalCents,
      links: { investmentId: inv._id },
      createdBy: admin._id,
    });
    await ctx.db.patch("investments", inv._id, { status: "cancelled", cancelledReason: reason, nextPayoutAt: undefined, autoReinvest: false });
    await writeAudit(ctx, {
      actorId: admin._id,
      actorRole: "admin",
      action: "investment.cancel",
      targetTable: "investments",
      targetId: inv._id,
      subjectUserId: inv.userId,
      reason,
      before: { status: "active", payoutsMade: inv.payoutsMade },
      after: { status: "cancelled", balanceAfter: entry.after },
    });
    await notify(ctx, inv.userId, {
      kind: "investment.cancelled",
      title: `${inv.terms.name} cancelled`,
      body: `Your principal of $${(inv.principalCents / 100).toFixed(2)} was returned to your available balance. Earnings already paid stay in your account.`,
      href: `/dashboard/investments/${inv._id}`,
      email: {
        template: "investment.cancelled",
        props: { planName: inv.terms.name, principalCents: inv.principalCents, earnedCents: inv.paidEarningsCents, ref: inv.ref, investmentId: inv._id },
        category: "critical",
      },
    });
    return null;
  },
});

/** "Run due payout now" — only when the next payout is overdue (same code path as the cron). */
export const runDuePayout = mutation({
  args: { investmentId: v.id("investments") },
  returns: v.object({ paid: v.boolean() }),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const inv = await ctx.db.get("investments", args.investmentId);
    if (inv === null) fail("NOT_FOUND", "Investment not found.");
    if (inv.status !== "active" || inv.nextPayoutAt === undefined || inv.nextPayoutAt > Date.now()) {
      fail("INVALID_STATE", "No payout is overdue on this investment.");
    }
    const paid = await payNext(ctx, inv._id, Date.now());
    await writeAudit(ctx, { actorId: admin._id, actorRole: "admin", action: "investment.run_payout", targetTable: "investments", targetId: inv._id, subjectUserId: inv.userId, meta: { paid } });
    return { paid };
  },
});
