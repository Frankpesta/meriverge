import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { internalMutation, mutation, query } from "./_generated/server";
import { writeAudit } from "./lib/audit";
import { assertNotMaintenance, requireApprovedUser } from "./lib/auth";
import { insertInvestment, matureOne, payNext, scheduleOf, termsOf } from "./lib/engine";
import { fail } from "./lib/errors";
import { getBalanceRow, postLedgerEntry, splitAvailableFirst } from "./lib/ledger";
import { SERVICE_LABEL } from "./lib/labels";
import { assertCents } from "./lib/money";
import { notify } from "./lib/notify";
import { payoutTimes } from "./lib/schedule";
import { vInvestmentStatus, vPayoutFrequency, vRatePeriod, vService, vTermUnit } from "./lib/validators";

// docs/04 §9. Principal is locked until maturity; earnings land in `earnings` on schedule.
const DAY = 86_400_000;
const BATCH = 100;

const vInvestment = v.object({
  id: v.id("investments"),
  ref: v.string(),
  planId: v.id("plans"),
  terms: v.object({
    name: v.string(),
    tier: v.string(),
    service: vService,
    rateBps: v.number(),
    ratePeriod: vRatePeriod,
    termValue: v.number(),
    termUnit: vTermUnit,
    payoutFrequency: vPayoutFrequency,
  }),
  principalCents: v.number(),
  expectedTotalEarningsCents: v.number(),
  paidEarningsCents: v.number(),
  payoutsTotal: v.number(),
  payoutsMade: v.number(),
  autoReinvest: v.boolean(),
  allowAutoReinvest: v.boolean(),
  status: vInvestmentStatus,
  startAt: v.number(),
  endAt: v.number(),
  nextPayoutAt: v.optional(v.number()),
  nextPayoutCents: v.optional(v.number()),
  reinvestedIntoId: v.optional(v.id("investments")),
  reinvestedFromId: v.optional(v.id("investments")),
  cancelledReason: v.optional(v.string()),
  createdAt: v.number(),
});

export async function shapeInvestment(ctx: { db: { get: (t: "plans", id: Doc<"plans">["_id"]) => Promise<Doc<"plans"> | null> } }, inv: Doc<"investments">) {
  const plan = await ctx.db.get("plans", inv.planId);
  const s = scheduleOf(inv);
  const k = inv.payoutsMade + 1;
  return {
    id: inv._id,
    ref: inv.ref,
    planId: inv.planId,
    terms: inv.terms,
    principalCents: inv.principalCents,
    expectedTotalEarningsCents: inv.expectedTotalEarningsCents,
    paidEarningsCents: inv.paidEarningsCents,
    payoutsTotal: inv.payoutsTotal,
    payoutsMade: inv.payoutsMade,
    autoReinvest: inv.autoReinvest,
    allowAutoReinvest: plan?.allowAutoReinvest ?? false,
    status: inv.status,
    startAt: inv.startAt,
    endAt: inv.endAt,
    nextPayoutAt: inv.nextPayoutAt,
    nextPayoutCents: inv.nextPayoutAt !== undefined && k <= s.payoutsTotal ? (k === s.payoutsTotal ? s.lastPayoutCents : s.perPayoutCents) : undefined,
    reinvestedIntoId: inv.reinvestedIntoId,
    reinvestedFromId: inv.reinvestedFromId,
    cancelledReason: inv.cancelledReason,
    createdAt: inv.createdAt,
  };
}

export const create = mutation({
  args: { planId: v.id("plans"), amountCents: v.number(), autoReinvest: v.boolean() },
  returns: v.object({ investmentId: v.id("investments"), ref: v.string() }),
  handler: async (ctx, args) => {
    const user = await requireApprovedUser(ctx);
    await assertNotMaintenance(ctx);
    const plan = await ctx.db.get("plans", args.planId);
    if (plan === null || !plan.isLatest || plan.status !== "active") {
      fail("INVALID_STATE", "This plan has been updated or is no longer available. Refresh to see the current terms.");
    }
    assertCents(args.amountCents, { min: 1, label: "Amount" });
    if (args.amountCents < plan.minCents) fail("BELOW_MINIMUM", `The minimum for ${plan.name} is $${(plan.minCents / 100).toLocaleString("en-US")}.`);
    if (args.amountCents > plan.maxCents) fail("ABOVE_MAXIMUM", `The maximum for ${plan.name} is $${(plan.maxCents / 100).toLocaleString("en-US")}.`);
    const balance = await getBalanceRow(ctx, user._id);
    if (balance === null) fail("INSUFFICIENT_FUNDS", "Deposit funds before investing.");
    const split = splitAvailableFirst(args.amountCents, balance); // throws INSUFFICIENT_FUNDS

    const now = Date.now();
    const inv = await insertInvestment(ctx, { userId: user._id, plan, principalCents: args.amountCents, autoReinvest: args.autoReinvest, startAt: now });
    await postLedgerEntry(ctx, {
      userId: user._id,
      type: "investment",
      ref: inv.ref,
      description: `Invested · ${plan.name}`,
      dAvailable: -split.fromAvailable,
      dEarnings: -split.fromEarnings,
      dInvested: args.amountCents,
      links: { investmentId: inv.id },
    });
    await writeAudit(ctx, {
      actorId: user._id,
      actorRole: "user",
      action: "investment.create",
      targetTable: "investments",
      targetId: inv.id,
      subjectUserId: user._id,
      after: { ref: inv.ref, planId: plan._id, version: plan.version, principalCents: args.amountCents, split, autoReinvest: args.autoReinvest && plan.allowAutoReinvest },
    });
    await notify(ctx, user._id, {
      kind: "investment.confirmed",
      title: `Investment confirmed · ${plan.name}`,
      body: `$${(args.amountCents / 100).toFixed(2)} invested. ${inv.schedule.payoutsTotal} payout${inv.schedule.payoutsTotal === 1 ? "" : "s"}, maturing ${new Date(inv.schedule.endAt).toUTCString().slice(5, 16)}.`,
      href: `/dashboard/investments/${inv.id}`,
      email: {
        template: "investment.confirmed",
        props: {
          ref: inv.ref,
          investmentId: inv.id,
          planName: plan.name,
          service: SERVICE_LABEL[plan.service],
          principalCents: args.amountCents,
          rateBps: plan.rateBps,
          ratePeriod: plan.ratePeriod,
          termValue: plan.termValue,
          termUnit: plan.termUnit,
          payoutFrequency: plan.payoutFrequency,
          payoutsTotal: inv.schedule.payoutsTotal,
          totalEarningsCents: inv.schedule.totalEarningsCents,
          endAt: inv.schedule.endAt,
          autoReinvest: args.autoReinvest && plan.allowAutoReinvest,
        },
        category: "critical",
      },
    });
    return { investmentId: inv.id, ref: inv.ref };
  },
});

export const setAutoReinvest = mutation({
  args: { investmentId: v.id("investments"), autoReinvest: v.boolean() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireApprovedUser(ctx);
    const inv = await ctx.db.get("investments", args.investmentId);
    if (inv === null || inv.userId !== user._id) fail("NOT_FOUND", "Investment not found.");
    if (inv.status !== "active") fail("INVALID_STATE", "Only active investments can change auto-reinvest.");
    const plan = await ctx.db.get("plans", inv.planId);
    if (args.autoReinvest && !plan?.allowAutoReinvest) fail("INVALID_STATE", "This plan doesn't allow auto-reinvest.");
    if (Date.now() >= inv.endAt - DAY) fail("INVALID_STATE", "Auto-reinvest can't be changed in the last 24 hours before maturity.");
    if (inv.autoReinvest === args.autoReinvest) return null;
    await ctx.db.patch("investments", inv._id, { autoReinvest: args.autoReinvest });
    await writeAudit(ctx, {
      actorId: user._id,
      actorRole: "user",
      action: "investment.toggle_reinvest",
      targetTable: "investments",
      targetId: inv._id,
      subjectUserId: user._id,
      before: { autoReinvest: inv.autoReinvest },
      after: { autoReinvest: args.autoReinvest },
    });
    return null;
  },
});

export const mine = query({
  args: { status: v.union(v.literal("active"), v.literal("matured"), v.literal("all")), paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    const user = await requireApprovedUser(ctx);
    const base =
      args.status === "all"
        ? ctx.db.query("investments").withIndex("by_user_time", (q) => q.eq("userId", user._id))
        : args.status === "active"
          ? ctx.db.query("investments").withIndex("by_user_status", (q) => q.eq("userId", user._id).eq("status", "active"))
          : ctx.db.query("investments").withIndex("by_user_status", (q) => q.eq("userId", user._id).eq("status", "matured"));
    const page = await base.order("desc").paginate(args.paginationOpts);
    return { ...page, page: await Promise.all(page.page.map((i) => shapeInvestment(ctx, i))) };
  },
});

/** Summary row: total invested, expected earnings remaining, next payout. */
export const summary = query({
  args: {},
  returns: v.object({
    investedCents: v.number(),
    remainingEarningsCents: v.number(),
    activeCount: v.number(),
    nextPayout: v.union(v.null(), v.object({ at: v.number(), cents: v.number(), planName: v.string() })),
  }),
  handler: async (ctx) => {
    const user = await requireApprovedUser(ctx);
    const active = await ctx.db.query("investments").withIndex("by_user_status", (q) => q.eq("userId", user._id).eq("status", "active")).take(500);
    let next: { at: number; cents: number; planName: string } | null = null;
    for (const inv of active) {
      if (inv.nextPayoutAt === undefined) continue;
      if (next === null || inv.nextPayoutAt < next.at) {
        const shaped = await shapeInvestment(ctx, inv);
        next = { at: inv.nextPayoutAt, cents: shaped.nextPayoutCents ?? 0, planName: inv.terms.name };
      }
    }
    return {
      investedCents: active.reduce((s, i) => s + i.principalCents, 0),
      remainingEarningsCents: active.reduce((s, i) => s + i.expectedTotalEarningsCents - i.paidEarningsCents, 0),
      activeCount: active.length,
      nextPayout: next,
    };
  },
});

export const get = query({
  args: { investmentId: v.id("investments") },
  returns: v.union(
    v.null(),
    v.object({
      investment: vInvestment,
      schedule: v.array(v.object({ index: v.number(), at: v.number(), cents: v.number(), paidAt: v.optional(v.number()) })),
      ledger: v.array(v.object({ id: v.id("ledgerEntries"), ref: v.string(), type: v.string(), description: v.string(), dAvailable: v.number(), dEarnings: v.number(), dInvested: v.number(), createdAt: v.number() })),
      relatedRefs: v.object({ from: v.optional(v.string()), into: v.optional(v.string()) }),
    }),
  ),
  handler: async (ctx, args) => {
    const user = await requireApprovedUser(ctx);
    const inv = await ctx.db.get("investments", args.investmentId);
    if (inv === null || inv.userId !== user._id) return null;
    const s = scheduleOf(inv);
    const times = payoutTimes(termsOf(inv), s);
    const paid = await ctx.db.query("payouts").withIndex("by_investment", (q) => q.eq("investmentId", inv._id)).take(2000);
    const paidBy = new Map(paid.map((p) => [p.index, p]));
    const schedule = times.map((at, i) => {
      const k = i + 1;
      const p = paidBy.get(k);
      return { index: k, at, cents: p ? p.amountCents : k === s.payoutsTotal ? s.lastPayoutCents : s.perPayoutCents, paidAt: p?.paidAt };
    });
    const ledger = await ctx.db.query("ledgerEntries").withIndex("by_investment", (q) => q.eq("investmentId", inv._id)).order("desc").take(50);
    const from = inv.reinvestedFromId ? await ctx.db.get("investments", inv.reinvestedFromId) : null;
    const into = inv.reinvestedIntoId ? await ctx.db.get("investments", inv.reinvestedIntoId) : null;
    return {
      investment: await shapeInvestment(ctx, inv),
      schedule,
      ledger: ledger.map((e) => ({ id: e._id, ref: e.ref, type: e.type, description: e.description, dAvailable: e.dAvailable, dEarnings: e.dEarnings, dInvested: e.dInvested, createdAt: e.createdAt })),
      relatedRefs: { from: from?.ref, into: into?.ref },
    };
  },
});

// ── Crons (convex/crons.ts) ────────────────────────────────────────────────────────────────────────────

/** Every 15 min: fan out one payOne per due investment; reschedule itself while a full batch was found. */
export const processDuePayouts = internalMutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const now = Date.now();
    const due = await ctx.db
      .query("investments")
      .withIndex("by_status_nextPayout", (q) => q.eq("status", "active").lte("nextPayoutAt", now))
      .take(BATCH);
    const real = due.filter((d) => d.nextPayoutAt !== undefined);
    for (const inv of real) await ctx.scheduler.runAfter(0, internal.investments.payOne, { investmentId: inv._id });
    if (due.length === BATCH) await ctx.scheduler.runAfter(1000, internal.investments.processDuePayouts, {});
    return real.length;
  },
});

/** One payout per transaction; loops (via the scheduler) if several are overdue. Idempotent. */
export const payOne = internalMutation({
  args: { investmentId: v.id("investments") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const now = Date.now();
    const paid = await payNext(ctx, args.investmentId, now);
    const inv = await ctx.db.get("investments", args.investmentId);
    if (paid && inv?.status === "active" && inv.nextPayoutAt !== undefined && inv.nextPayoutAt <= now) {
      await ctx.scheduler.runAfter(0, internal.investments.payOne, { investmentId: args.investmentId });
    }
    return null;
  },
});

export const processMaturities = internalMutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const now = Date.now();
    const due = await ctx.db
      .query("investments")
      .withIndex("by_status_end", (q) => q.eq("status", "active").lte("endAt", now))
      .take(BATCH);
    for (const inv of due) await ctx.scheduler.runAfter(0, internal.investments.matureInvestment, { investmentId: inv._id });
    if (due.length === BATCH) await ctx.scheduler.runAfter(1000, internal.investments.processMaturities, {});
    return due.length;
  },
});

export const matureInvestment = internalMutation({
  args: { investmentId: v.id("investments") },
  returns: v.string(),
  handler: async (ctx, args) => await matureOne(ctx, args.investmentId, Date.now()),
});
