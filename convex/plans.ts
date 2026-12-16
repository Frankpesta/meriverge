import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { query } from "./_generated/server";
import { requireApprovedUser } from "./lib/auth";
import { getBalanceRow, withdrawableCents } from "./lib/ledger";
import { vPayoutFrequency, vRatePeriod, vService, vTermUnit } from "./lib/validators";

// docs/04 §8 "plans.listActive" + docs/05 §3–4.

export const vPublicPlan = v.object({
  id: v.id("plans"),
  service: vService,
  tier: v.string(),
  name: v.string(),
  slug: v.string(),
  description: v.optional(v.string()),
  rateBps: v.number(),
  ratePeriod: vRatePeriod,
  termValue: v.number(),
  termUnit: vTermUnit,
  minCents: v.number(),
  maxCents: v.number(),
  payoutFrequency: vPayoutFrequency,
  isPopular: v.boolean(),
  allowAutoReinvest: v.boolean(),
});

export function publicPlan(p: Doc<"plans">) {
  return {
    id: p._id,
    service: p.service,
    tier: p.tier,
    name: p.name,
    slug: p.slug,
    description: p.description,
    rateBps: p.rateBps,
    ratePeriod: p.ratePeriod,
    termValue: p.termValue,
    termUnit: p.termUnit,
    minCents: p.minCents,
    maxCents: p.maxCents,
    payoutFrequency: p.payoutFrequency,
    isPopular: p.isPopular,
    allowAutoReinvest: p.allowAutoReinvest,
  };
}

/** Latest active versions, sorted by service then sortOrder, plus the caller's withdrawable balance. */
export const listActive = query({
  args: {},
  returns: v.object({ plans: v.array(vPublicPlan), withdrawableCents: v.number() }),
  handler: async (ctx) => {
    const user = await requireApprovedUser(ctx);
    const rows = await ctx.db
      .query("plans")
      .withIndex("by_latest_status", (q) => q.eq("isLatest", true).eq("status", "active"))
      .take(500);
    const balance = await getBalanceRow(ctx, user._id);
    return {
      plans: rows.map(publicPlan),
      withdrawableCents: balance ? withdrawableCents(balance) : 0,
    };
  },
});

/** A single active plan by id or slug (deep links). Returns null when hidden/retired/superseded. */
export const get = query({
  args: { idOrSlug: v.string() },
  returns: v.union(v.null(), v.object({ plan: vPublicPlan, withdrawableCents: v.number() })),
  handler: async (ctx, args) => {
    const user = await requireApprovedUser(ctx);
    let plan: Doc<"plans"> | null = null;
    const id = ctx.db.normalizeId("plans", args.idOrSlug);
    if (id) plan = await ctx.db.get("plans", id);
    if (plan === null) {
      plan = (await ctx.db.query("plans").withIndex("by_slug", (q) => q.eq("slug", args.idOrSlug)).take(20)).find((p) => p.isLatest) ?? null;
    }
    // An old version link resolves to the family's latest version.
    if (plan && !plan.isLatest) {
      const fam = plan.familyId;
      plan = await ctx.db.query("plans").withIndex("by_family_version", (q) => q.eq("familyId", fam)).order("desc").first();
    }
    if (plan === null || plan.status !== "active") return null;
    const balance = await getBalanceRow(ctx, user._id);
    return { plan: publicPlan(plan), withdrawableCents: balance ? withdrawableCents(balance) : 0 };
  },
});
