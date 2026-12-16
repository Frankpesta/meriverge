import type { Doc } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";

export type PlatformSettings = Omit<Doc<"settings">, "_id" | "_creationTime">;

/** Defaults used until an admin saves settings (and by the seed script). */
export const DEFAULT_SETTINGS: PlatformSettings = {
  key: "platform",
  referralBps: 500,
  requireTwoFactorForWithdrawals: false,
  maintenanceMode: false,
  maintenanceMessage: undefined,
  adminNotifyEmail: undefined,
  depositReviewHours: 24,
  contact: { phone: "", email: "support@merivergesolutions.com", whatsapp: "", telegram: "", address: "" },
  company: { legalName: "", rcNumber: "", jurisdiction: "", incorporatedOn: "", regulator: "", licenceNumber: "" },
  showActivityFeed: false,
  updatedAt: 0,
};

export async function getSettingsDoc(ctx: QueryCtx): Promise<Doc<"settings"> | null> {
  return await ctx.db
    .query("settings")
    .withIndex("by_key", (q) => q.eq("key", "platform"))
    .unique();
}

export async function getSettings(ctx: QueryCtx): Promise<PlatformSettings> {
  return (await getSettingsDoc(ctx)) ?? DEFAULT_SETTINGS;
}
