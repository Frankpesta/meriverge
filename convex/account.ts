import { invalidateSessions, modifyAccountCredentials, retrieveAccount, getAuthSessionId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { action, internalMutation, internalQuery, mutation, query, type ActionCtx } from "./_generated/server";
import { writeAudit } from "./lib/audit";
import { requireUser } from "./lib/auth";
import { fail } from "./lib/errors";
import { notify } from "./lib/notify";
import { passwordProblem } from "./lib/password";
import { enforceLimit } from "./lib/rateLimit";
import { buildSearchText } from "./lib/users";

// Settings: profile, email preferences, password (docs/05 §18). Allowed before KYC approval.

export const profile = query({
  args: {},
  returns: v.object({
    firstName: v.string(),
    lastName: v.string(),
    email: v.string(),
    phone: v.string(),
    country: v.string(),
    publicRef: v.string(),
    kycStatus: v.string(),
    identityLocked: v.boolean(),
    emailPrefs: v.object({ earnings: v.boolean(), announcements: v.boolean() }),
  }),
  handler: async (ctx) => {
    const user = await requireUser(ctx, { allowSuspended: true });
    const kyc = user.kycStatus ?? "not_submitted";
    return {
      firstName: user.firstName ?? "",
      lastName: user.lastName ?? "",
      email: user.email ?? "",
      phone: user.phone ?? "",
      country: user.country ?? "",
      publicRef: user.publicRef ?? "",
      kycStatus: kyc,
      // Name and country lock once documents are submitted (they must match the ID).
      identityLocked: kyc === "pending" || kyc === "approved",
      emailPrefs: user.emailPrefs ?? { earnings: true, announcements: true },
    };
  },
});

export const updateProfile = mutation({
  args: {
    phone: v.string(),
    firstName: v.optional(v.string()),
    lastName: v.optional(v.string()),
    country: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const phone = args.phone.replace(/[\s()-]/g, "");
    if (!/^\+?[0-9]{7,15}$/.test(phone)) fail("VALIDATION", "Enter a valid phone number, including country code.");
    const patch: { phone: string; firstName?: string; lastName?: string; country?: string; name?: string; searchText?: string } = { phone };
    const locked = user.kycStatus === "pending" || user.kycStatus === "approved";
    const wantsIdentityChange =
      (args.firstName !== undefined && args.firstName.trim() !== user.firstName) ||
      (args.lastName !== undefined && args.lastName.trim() !== user.lastName) ||
      (args.country !== undefined && args.country !== user.country);
    if (wantsIdentityChange) {
      if (locked) fail("FORBIDDEN", "Your name and country are locked after verification. Contact support to change them.");
      const firstName = (args.firstName ?? user.firstName ?? "").trim();
      const lastName = (args.lastName ?? user.lastName ?? "").trim();
      const country = (args.country ?? user.country ?? "").toUpperCase();
      if (!firstName || firstName.length > 60 || !lastName || lastName.length > 60) fail("VALIDATION", "Enter your first and last name.");
      if (!/^[A-Z]{2}$/.test(country)) fail("VALIDATION", "Choose your country.");
      Object.assign(patch, { firstName, lastName, country, name: `${firstName} ${lastName}` });
    }
    patch.searchText = buildSearchText({
      firstName: patch.firstName ?? user.firstName,
      lastName: patch.lastName ?? user.lastName,
      email: user.email,
      publicRef: user.publicRef,
    });
    await ctx.db.patch("users", user._id, patch);
    await writeAudit(ctx, {
      actorId: user._id,
      actorRole: user.role === "admin" ? "admin" : "user",
      action: "user.update_profile",
      targetTable: "users",
      targetId: user._id,
      subjectUserId: user._id,
      before: { phone: user.phone, firstName: user.firstName, lastName: user.lastName, country: user.country },
      after: { phone: patch.phone, firstName: patch.firstName, lastName: patch.lastName, country: patch.country },
    });
    return null;
  },
});

export const setEmailPrefs = mutation({
  args: { earnings: v.boolean(), announcements: v.boolean() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx, { allowSuspended: true });
    await ctx.db.patch("users", user._id, { emailPrefs: { earnings: args.earnings, announcements: args.announcements } });
    return null;
  },
});

// ── Change password (needs the current password; signs out other sessions) ─────────────────────────────

export const passwordActor = internalQuery({
  args: {},
  returns: v.object({ userId: v.id("users"), email: v.string(), sessionId: v.id("authSessions") }),
  handler: async (ctx) => {
    const user = await requireUser(ctx, { allowSuspended: true });
    const sessionId = await getAuthSessionId(ctx);
    if (sessionId === null || !user.email) fail("UNAUTHENTICATED", "Please sign in again.");
    return { userId: user._id, email: user.email, sessionId };
  },
});

export const passwordAttempt = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const user = await requireUser(ctx, { allowSuspended: true });
    await enforceLimit(ctx, "twoFactorVerify", `pw:${user._id}`);
    return null;
  },
});

export const passwordChanged = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const user = await requireUser(ctx, { allowSuspended: true });
    await writeAudit(ctx, {
      actorId: user._id,
      actorRole: user.role === "admin" ? "admin" : "user",
      action: "user.password_change",
      targetTable: "users",
      targetId: user._id,
      subjectUserId: user._id,
    });
    await notify(ctx, user._id, {
      kind: "security.password_changed",
      title: "Password changed",
      body: "Your password was changed and your other devices were signed out.",
      href: "/dashboard/settings/security",
      inApp: user.role !== "admin",
      email: { template: "security.password_changed", props: {}, category: "critical" },
    });
    return null;
  },
});

function requirePasswordActor(ctx: ActionCtx): Promise<{ userId: Id<"users">; email: string; sessionId: Id<"authSessions"> }> {
  return ctx.runQuery(internal.account.passwordActor, {});
}

export const changePassword = action({
  args: { currentPassword: v.string(), newPassword: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const actor = await requirePasswordActor(ctx);
    const problem = passwordProblem(args.newPassword);
    if (problem) fail("VALIDATION", problem);
    if (args.newPassword === args.currentPassword) fail("VALIDATION", "Choose a password you haven't used here before.");
    await ctx.runMutation(internal.account.passwordAttempt, {});
    try {
      await retrieveAccount(ctx, { provider: "password", account: { id: actor.email, secret: args.currentPassword } });
    } catch {
      fail("VALIDATION", "Your current password is incorrect.");
    }
    await modifyAccountCredentials(ctx, { provider: "password", account: { id: actor.email, secret: args.newPassword } });
    await invalidateSessions(ctx, { userId: actor.userId, except: [actor.sessionId] });
    await ctx.runMutation(internal.account.passwordChanged, {});
    return null;
  },
});
