import { v } from "convex/values";
import { env, internalMutation, internalQuery } from "./_generated/server";
import { postLedgerEntry } from "./lib/ledger";

// E2E-only helpers. Every function is internal and refuses to run unless env.E2E === "true".
// Playwright reads codes with `npx convex run testing:latestOtp '{"email":"..."}'`.

const otpStore = "e2eOtps";

export const recordOtp = internalMutation({
  args: { email: v.string(), code: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    if (env.E2E !== "true") return null;
    await ctx.db.insert("counters", { name: `${otpStore}:${args.email.toLowerCase()}`, value: Number(args.code) });
    return null;
  },
});

export const latestOtp = internalQuery({
  args: { email: v.string() },
  returns: v.union(v.string(), v.null()),
  handler: async (ctx, args) => {
    if (env.E2E !== "true") return null;
    const rows = await ctx.db
      .query("counters")
      .withIndex("by_name", (q) => q.eq("name", `${otpStore}:${args.email.toLowerCase()}`))
      .order("desc")
      .take(1);
    return rows[0] ? String(rows[0].value).padStart(6, "0") : null;
  },
});

/** E2E only: promote a test account to admin without touching ADMIN_EMAILS. */
export const makeAdmin = internalMutation({
  args: { email: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    if (env.E2E !== "true") return null;
    const user = await ctx.db
      .query("users")
      .withIndex("email", (q) => q.eq("email", args.email.toLowerCase()))
      .unique();
    if (user) await ctx.db.patch("users", user._id, { role: "admin" });
    return null;
  },
});

/** E2E only: latest KYC submission id for an email. */
export const latestSubmission = internalQuery({
  args: { email: v.string() },
  returns: v.union(v.id("kycSubmissions"), v.null()),
  handler: async (ctx, args) => {
    if (env.E2E !== "true") return null;
    const user = await ctx.db
      .query("users")
      .withIndex("email", (q) => q.eq("email", args.email.toLowerCase()))
      .unique();
    if (!user) return null;
    const sub = await ctx.db
      .query("kycSubmissions")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .order("desc")
      .first();
    return sub?._id ?? null;
  },
});

/** E2E only: mark a test user's KYC approved (the KYC UI has its own spec). */
export const approveKyc = internalMutation({
  args: { email: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    if (env.E2E !== "true") return null;
    const user = await ctx.db
      .query("users")
      .withIndex("email", (q) => q.eq("email", args.email.toLowerCase()))
      .unique();
    if (user) await ctx.db.patch("users", user._id, { kycStatus: "approved", kycApprovedAt: Date.now() });
    return null;
  },
});

/** E2E only: soft-delete test wallets with this address (skips any with pending deposits). */
export const retireWallets = internalMutation({
  args: { address: v.string() },
  returns: v.number(),
  handler: async (ctx, args) => {
    if (env.E2E !== "true") return 0;
    let retired = 0;
    for (const w of await ctx.db.query("wallets").take(500)) {
      if (w.address !== args.address || w.deletedAt !== undefined) continue;
      const pending = await ctx.db.query("deposits").withIndex("by_wallet", (q) => q.eq("walletId", w._id).eq("status", "pending")).first();
      if (pending) continue;
      await ctx.db.patch("wallets", w._id, { deletedAt: Date.now(), isActive: false, withdrawalsEnabled: false });
      retired++;
    }
    return retired;
  },
});

/** E2E only: credit a test user's available balance through the ledger. */
export const creditBalance = internalMutation({
  args: { email: v.string(), cents: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    if (env.E2E !== "true") return null;
    const user = await ctx.db
      .query("users")
      .withIndex("email", (q) => q.eq("email", args.email.toLowerCase()))
      .unique();
    if (!user) return null;
    await postLedgerEntry(ctx, { userId: user._id, type: "deposit", ref: "DEP-E2E", description: "E2E test funding", dAvailable: args.cents, lifetime: { deposited: args.cents } });
    return null;
  },
});

/** E2E only: retire plans named exactly `name` (must start with "E2E "). */
export const retireE2EPlans = internalMutation({
  args: { name: v.string() },
  returns: v.number(),
  handler: async (ctx, args) => {
    if (env.E2E !== "true") return 0;
    let n = 0;
    for (const status of ["active", "hidden"] as const) {
      const rows = await ctx.db.query("plans").withIndex("by_latest_status", (q) => q.eq("isLatest", true).eq("status", status)).take(500);
      for (const p of rows) {
        if (!p.name.startsWith("E2E ") || p.name !== args.name) continue;
        await ctx.db.patch("plans", p._id, { status: "retired" });
        n++;
      }
    }
    return n;
  },
});
