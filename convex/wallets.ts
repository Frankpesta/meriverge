import { v } from "convex/values";
import { query } from "./_generated/server";
import { requireApprovedUser } from "./lib/auth";

// Active company wallets for the deposit page (docs/05 §7). Internal labels are never returned.
export const listActive = query({
  args: {},
  returns: v.array(
    v.object({
      id: v.id("wallets"),
      coin: v.string(),
      network: v.string(),
      networkKey: v.string(),
      address: v.string(),
      minDepositCents: v.number(),
    }),
  ),
  handler: async (ctx) => {
    await requireApprovedUser(ctx);
    const rows = await ctx.db
      .query("wallets")
      .withIndex("by_active", (q) => q.eq("isActive", true))
      .take(100);
    return rows
      .filter((w) => w.deletedAt === undefined)
      .map((w) => ({ id: w._id, coin: w.coin, network: w.network, networkKey: w.networkKey, address: w.address, minDepositCents: w.minDepositCents }));
  },
});
