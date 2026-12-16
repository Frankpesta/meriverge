import { v } from "convex/values";
import { env, internalMutation, internalQuery } from "./_generated/server";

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
