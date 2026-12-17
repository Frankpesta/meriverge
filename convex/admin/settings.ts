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

// ── Full settings page (docs/06 §16): each card saves its own section ─────────────────────────────────

const vContact = v.object({ phone: v.string(), email: v.string(), whatsapp: v.string(), telegram: v.string(), address: v.string() });
const vCompany = v.object({
  legalName: v.string(),
  rcNumber: v.string(),
  jurisdiction: v.string(),
  incorporatedOn: v.string(),
  regulator: v.string(),
  licenceNumber: v.string(),
});

export const get = query({
  args: {},
  returns: v.object({
    referralBps: v.number(),
    requireTwoFactorForWithdrawals: v.boolean(),
    maintenanceMode: v.boolean(),
    maintenanceMessage: v.string(),
    adminNotifyEmail: v.string(),
    depositReviewHours: v.number(),
    contact: vContact,
    company: vCompany,
    showActivityFeed: v.boolean(),
    updatedAt: v.number(),
  }),
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const s = (await getSettingsDoc(ctx)) ?? DEFAULT_SETTINGS;
    return {
      referralBps: s.referralBps,
      requireTwoFactorForWithdrawals: s.requireTwoFactorForWithdrawals,
      maintenanceMode: s.maintenanceMode,
      maintenanceMessage: s.maintenanceMessage ?? "",
      adminNotifyEmail: s.adminNotifyEmail ?? "",
      depositReviewHours: s.depositReviewHours,
      contact: s.contact,
      company: s.company,
      showActivityFeed: s.showActivityFeed,
      updatedAt: s.updatedAt,
    };
  },
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const clean = (s: string, max: number, label: string) => {
  const t = s.trim();
  if (t.length > max) fail("VALIDATION", `${label} must be ${max} characters or fewer.`);
  return t;
};

export const update = mutation({
  args: {
    section: v.union(
      v.object({ kind: v.literal("referrals"), referralBps: v.number() }),
      v.object({ kind: v.literal("security"), requireTwoFactorForWithdrawals: v.boolean() }),
      v.object({ kind: v.literal("maintenance"), maintenanceMode: v.boolean(), maintenanceMessage: v.string() }),
      v.object({ kind: v.literal("deposits"), depositReviewHours: v.number() }),
      v.object({ kind: v.literal("contact"), contact: vContact }),
      v.object({ kind: v.literal("company"), company: vCompany }),
      v.object({ kind: v.literal("notifications"), adminNotifyEmail: v.string() }),
      v.object({ kind: v.literal("marketing"), showActivityFeed: v.boolean() }),
    ),
  },
  returns: v.null(),
  handler: async (ctx, { section }) => {
    const admin = await requireAdmin(ctx);
    let patch: Partial<typeof DEFAULT_SETTINGS> = {};
    switch (section.kind) {
      case "referrals":
        if (!Number.isInteger(section.referralBps) || section.referralBps < 0 || section.referralBps > 5000) {
          fail("VALIDATION", "Referral percentage must be between 0% and 50%, in steps of 0.01%.");
        }
        patch = { referralBps: section.referralBps };
        break;
      case "security":
        patch = { requireTwoFactorForWithdrawals: section.requireTwoFactorForWithdrawals };
        break;
      case "maintenance": {
        const message = clean(section.maintenanceMessage, 280, "The maintenance message");
        patch = { maintenanceMode: section.maintenanceMode, maintenanceMessage: message || undefined };
        break;
      }
      case "deposits":
        if (!Number.isInteger(section.depositReviewHours) || section.depositReviewHours < 1 || section.depositReviewHours > 168) {
          fail("VALIDATION", "Review time must be a whole number of hours between 1 and 168.");
        }
        patch = { depositReviewHours: section.depositReviewHours };
        break;
      case "contact": {
        const c = section.contact;
        const contact = {
          phone: clean(c.phone, 40, "Phone"),
          email: clean(c.email, 120, "Email").toLowerCase(),
          whatsapp: clean(c.whatsapp, 40, "WhatsApp"),
          telegram: clean(c.telegram, 80, "Telegram"),
          address: clean(c.address, 300, "Office address"),
        };
        if (contact.email && !EMAIL_RE.test(contact.email)) fail("VALIDATION", "Enter a valid contact email.");
        patch = { contact };
        break;
      }
      case "company": {
        const c = section.company;
        if (c.incorporatedOn.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(c.incorporatedOn.trim())) fail("VALIDATION", "Use the date picker for the incorporation date.");
        patch = {
          company: {
            legalName: clean(c.legalName, 160, "Legal name"),
            rcNumber: clean(c.rcNumber, 60, "RC number"),
            jurisdiction: clean(c.jurisdiction, 120, "Jurisdiction"),
            incorporatedOn: c.incorporatedOn.trim(),
            regulator: clean(c.regulator, 160, "Regulator"),
            licenceNumber: clean(c.licenceNumber, 80, "Licence number"),
          },
        };
        break;
      }
      case "notifications": {
        const email = clean(section.adminNotifyEmail, 120, "Email").toLowerCase();
        if (email && !EMAIL_RE.test(email)) fail("VALIDATION", "Enter a valid email address.");
        patch = { adminNotifyEmail: email || undefined };
        break;
      }
      case "marketing":
        patch = { showActivityFeed: section.showActivityFeed };
        break;
    }
    const existing = await getSettingsDoc(ctx);
    const current = existing ?? DEFAULT_SETTINGS;
    const before = Object.fromEntries(Object.keys(patch).map((k) => [k, current[k as keyof typeof current]]));
    if (existing) await ctx.db.patch("settings", existing._id, { ...patch, updatedAt: Date.now() });
    else await ctx.db.insert("settings", { ...DEFAULT_SETTINGS, ...patch, updatedAt: Date.now() });
    await writeAudit(ctx, {
      actorId: admin._id,
      actorRole: "admin",
      action: "settings.update",
      targetTable: "settings",
      meta: { section: section.kind },
      before,
      after: patch,
    });
    return null;
  },
});
