import { v } from "convex/values";
import { internalMutation, internalQuery } from "../_generated/server";
import { getSettings } from "../lib/settings";
import { vEmailDeliveryStatus } from "../lib/validators";

/** Footer/contact values for every email, from platform settings. */
export const brandSettings = internalQuery({
  args: {},
  returns: v.object({
    contactEmail: v.string(),
    contactPhone: v.string(),
    companyLine: v.string(),
  }),
  handler: async (ctx) => {
    const s = await getSettings(ctx);
    const companyLine = [
      s.company.legalName,
      s.company.rcNumber ? `RC ${s.company.rcNumber}` : "",
      s.company.jurisdiction,
    ]
      .filter(Boolean)
      .join(" · ");
    return { contactEmail: s.contact.email, contactPhone: s.contact.phone, companyLine };
  },
});

export const recordDelivery = internalMutation({
  args: {
    to: v.string(),
    userId: v.optional(v.id("users")),
    campaignId: v.optional(v.id("emailCampaigns")),
    template: v.string(),
    status: vEmailDeliveryStatus,
    resendId: v.optional(v.string()),
    error: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await ctx.db.insert("emailDeliveries", { ...args, createdAt: Date.now() });
    return null;
  },
});
