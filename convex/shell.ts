import { v } from "convex/values";
import { query } from "./_generated/server";
import { requireAdmin, requireUser } from "./lib/auth";
import { getBalanceRow } from "./lib/ledger";
import { getSettings } from "./lib/settings";

// Small reactive queries for the dashboard/admin chrome (sidebar card, banners, badges).

/** Sidebar "Available balance" card + maintenance banner. Balance only for approved users. */
export const userChrome = query({
  args: {},
  returns: v.object({
    availableCents: v.union(v.number(), v.null()),
    maintenanceMessage: v.union(v.string(), v.null()),
  }),
  handler: async (ctx) => {
    const user = await requireUser(ctx, { allowSuspended: true });
    const settings = await getSettings(ctx);
    const row = user.kycStatus === "approved" ? await getBalanceRow(ctx, user._id) : null;
    return {
      availableCents: user.kycStatus === "approved" ? (row?.availableCents ?? 0) + (row?.earningsCents ?? 0) : null,
      maintenanceMessage: settings.maintenanceMode
        ? settings.maintenanceMessage || "Meriverge is undergoing maintenance. Deposits, withdrawals and investments are paused."
        : null,
    };
  },
});

/** Admin sidebar badges (docs/06 §0). Bounded counts; UI shows 99+. */
export const adminBadges = query({
  args: {},
  returns: v.object({ kyc: v.number(), payments: v.number(), tickets: v.number() }),
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const kyc = (await ctx.db.query("kycSubmissions").withIndex("by_status_time", (q) => q.eq("status", "pending")).take(100)).length;
    const deposits = (await ctx.db.query("deposits").withIndex("by_status_time", (q) => q.eq("status", "pending")).take(100)).length;
    const withdrawals = (await ctx.db.query("withdrawals").withIndex("by_status_time", (q) => q.eq("status", "pending")).take(100)).length;
    const tickets = (await ctx.db.query("tickets").withIndex("by_status", (q) => q.eq("status", "open")).take(100)).length;
    return { kyc, payments: deposits + withdrawals, tickets };
  },
});
