import { v } from "convex/values";
import { query } from "./_generated/server";
import { requireApprovedUser } from "./lib/auth";
import { getSettings } from "./lib/settings";

// docs/05 §13. Referred people are shown as "First name + initial" only (spec over design's usernames).
export const mine = query({
  args: {},
  returns: v.object({
    code: v.string(),
    percentBps: v.number(),
    stats: v.object({ invited: v.number(), firstDeposits: v.number(), rewardsCents: v.number(), awaiting: v.number() }),
    people: v.array(
      v.object({
        name: v.string(),
        initials: v.string(),
        joinedAt: v.number(),
        status: v.union(v.literal("awaiting_deposit"), v.literal("deposit_pending"), v.literal("rewarded"), v.literal("deposited")),
        rewardCents: v.optional(v.number()),
      }),
    ),
  }),
  handler: async (ctx) => {
    const user = await requireApprovedUser(ctx);
    const settings = await getSettings(ctx);
    const referred = await ctx.db
      .query("users")
      .withIndex("by_referredBy", (q) => q.eq("referredBy", user._id))
      .take(500);
    const rewards = await ctx.db
      .query("referralRewards")
      .withIndex("by_referrer", (q) => q.eq("referrerId", user._id))
      .take(500);
    const rewardBy = new Map(rewards.map((r) => [r.referredUserId, r.amountCents]));

    const people = [];
    for (const p of referred) {
      const first = (p.firstName ?? "").trim() || "Friend";
      const initial = (p.lastName ?? "").trim()[0];
      const reward = rewardBy.get(p._id);
      let status: "awaiting_deposit" | "deposit_pending" | "rewarded" | "deposited" = "awaiting_deposit";
      if (reward !== undefined) status = "rewarded";
      else {
        const dep = await ctx.db
          .query("deposits")
          .withIndex("by_user_status", (q) => q.eq("userId", p._id).eq("status", "deposited"))
          .first();
        if (dep) status = "deposited"; // deposited but no reward (e.g. reward was 0 or referrer was suspended at the time)
        else if (await ctx.db.query("deposits").withIndex("by_user_status", (q) => q.eq("userId", p._id).eq("status", "pending")).first()) {
          status = "deposit_pending";
        }
      }
      people.push({
        name: initial ? `${first} ${initial.toUpperCase()}.` : first,
        initials: (first[0] + (initial ?? "")).toUpperCase(),
        joinedAt: p._creationTime,
        status,
        rewardCents: reward,
      });
    }
    people.sort((a, b) => b.joinedAt - a.joinedAt);
    return {
      code: user.referralCode ?? "",
      percentBps: settings.referralBps,
      stats: {
        invited: referred.length,
        firstDeposits: people.filter((p) => p.status === "rewarded" || p.status === "deposited").length,
        rewardsCents: rewards.reduce((s, r) => s + r.amountCents, 0),
        awaiting: people.filter((p) => p.status === "awaiting_deposit" || p.status === "deposit_pending").length,
      },
      people,
    };
  },
});
