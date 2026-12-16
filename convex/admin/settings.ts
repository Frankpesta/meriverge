import { v } from "convex/values";
import { mutation, query } from "../_generated/server";
import { writeAudit } from "../lib/audit";
import { requireAdmin } from "../lib/auth";
import { fail } from "../lib/errors";
import { DEFAULT_SETTINGS, getSettingsDoc } from "../lib/settings";

// docs/04 §15. The full settings page arrives in Phase 8; the referral rate is edited from Wallets & fees now.

export const referral = query({
  args: {},
  returns: v.object({ referralBps: v.number() }),
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const s = await getSettingsDoc(ctx);
    return { referralBps: s?.referralBps ?? DEFAULT_SETTINGS.referralBps };
  },
});

export const updateReferral = mutation({
  args: { referralBps: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    if (!Number.isInteger(args.referralBps) || args.referralBps < 0 || args.referralBps > 5000) {
      fail("VALIDATION", "Referral percentage must be between 0% and 50%, in steps of 0.01%.");
    }
    const existing = await getSettingsDoc(ctx);
    const before = existing?.referralBps ?? DEFAULT_SETTINGS.referralBps;
    if (existing) {
      await ctx.db.patch("settings", existing._id, { referralBps: args.referralBps, updatedAt: Date.now() });
    } else {
      await ctx.db.insert("settings", { ...DEFAULT_SETTINGS, referralBps: args.referralBps, updatedAt: Date.now() });
    }
    await writeAudit(ctx, {
      actorId: admin._id,
      actorRole: "admin",
      action: "settings.update",
      targetTable: "settings",
      before: { referralBps: before },
      after: { referralBps: args.referralBps },
    });
    return null;
  },
});
